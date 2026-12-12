import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { answerProblems, cleanAnswers, type CareFormAnswers, type CareFormDefinition, type CareFormFrequency, type RequestUser, type StaffFormDue } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { CareFormsService } from './care-forms.service';
import { STAFF_FORM_RESPONSE_ENTITY } from './constants/care-form.constants';
import { formState, nextDueDay } from './helpers/form-schedule.helper';

/** The forms assigned to staff, what each person owes and when, and the answers they give. */
@Injectable()
export class CareStaffFormsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly forms: CareFormsService,
  ) {}

  /** What the signed-in person is expected to fill in. A row for them personally replaces the row for all staff. */
  async mine(user: RequestUser): Promise<StaffFormDue[]> {
    const organisationId = user.organisationId as string;
    const today = new Date();
    const midnight = new Date(`${today.toISOString().slice(0, 10)}T00:00:00Z`);
    const rows = await this.prisma.careFormAssignment.findMany({
      where: {
        organisationId, deletedAt: null, isActive: true, audience: 'STAFF',
        OR: [{ staffUserId: user.id }, { staffUserId: null }],
        AND: [
          { OR: [{ careHomeId: null }, this.access.homeFilter(user, 'clinical:create')] },
          { OR: [{ startsOn: null }, { startsOn: { lte: new Date(midnight.getTime() + 30 * 86_400_000) } }] },
          { OR: [{ endsOn: null }, { endsOn: { gte: midnight } }] },
        ],
      },
      orderBy: { formName: 'asc' },
    });
    const personal = new Set(rows.filter((row) => row.staffUserId === user.id).map((row) => row.formKey));
    const kept = rows.filter((row) => row.staffUserId === user.id || !personal.has(row.formKey));
    const last = await this.prisma.staffFormResponse.groupBy({ by: ['formKey'], where: { organisationId, staffUserId: user.id, formKey: { in: kept.map((row) => row.formKey) } }, _max: { submittedAt: true } });
    const lastByKey = new Map(last.map((row) => [row.formKey, row._max.submittedAt]));
    return kept.map((row) => {
      const lastCompletedAt = lastByKey.get(row.formKey) ?? null;
      const due = nextDueDay(row.frequency as CareFormFrequency, lastCompletedAt, row.startsOn, today);
      return { assignmentId: row.id, formKey: row.formKey, formName: row.formName, frequency: row.frequency as CareFormFrequency, lastCompletedAt: lastCompletedAt?.toISOString() ?? null, nextDueOn: due, state: formState(due, today) };
    });
  }

  async sheet(user: RequestUser, assignmentId: string) {
    const { form } = await this.resolve(user, assignmentId);
    return { key: form.key, name: form.name, version: form.version, definition: form.publishedDefinition as unknown as CareFormDefinition };
  }

  async submit(user: RequestUser, assignmentId: string, answers: CareFormAnswers) {
    const { assignment, form } = await this.resolve(user, assignmentId);
    const definition = form.publishedDefinition as unknown as CareFormDefinition;
    const problems = answerProblems(definition, answers);
    if (problems.length) throw new BadRequestException(problems.join(' '));
    const row = await this.prisma.staffFormResponse.create({
      data: {
        organisationId: assignment.organisationId, careHomeId: assignment.careHomeId, assignmentId: assignment.id, staffUserId: user.id, formKey: form.key, formName: form.name, formVersion: form.version,
        definition: definition as never, answers: cleanAnswers(definition, answers) as never, submittedById: user.id, submittedByName: user.name,
      },
    });
    await this.auditLog.record(user, { action: 'care.staff_form.submitted', entityType: STAFF_FORM_RESPONSE_ENTITY, entityId: row.id, careHomeId: row.careHomeId ?? undefined, metadata: { form: row.formName } });
    return { id: row.id };
  }

  /** The assignment must be one this person is expected to fill in, and its form still in use. */
  private async resolve(user: RequestUser, assignmentId: string) {
    const due = (await this.mine(user)).find((row) => row.assignmentId === assignmentId);
    const assignment = due ? await this.prisma.careFormAssignment.findFirst({ where: { id: assignmentId, organisationId: user.organisationId as string, deletedAt: null } }) : null;
    if (!assignment) throw new NotFoundException('That form is not one you are asked to fill in.');
    const form = (await this.forms.effective(assignment.organisationId, assignment.careHomeId)).find((row) => row.key === assignment.formKey && row.status === 'PUBLISHED');
    if (!form) throw new NotFoundException('That form is no longer in use.');
    return { assignment, form };
  }
}

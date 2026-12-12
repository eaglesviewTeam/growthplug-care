import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  answerProblems,
  cleanAnswers,
  hasPermission,
  journeySteps,
  type CareFormAnswers,
  type CareFormApplicability,
  type CareFormDefinition,
  type CareFormStage,
  type CareJourney,
  type CareResponseDetail,
  type RequestUser,
  type ResidentFormSheet,
  type ResidentFormState,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { CareFormsService } from './care-forms.service';
import { CareResidentService } from './care-resident.service';
import { CARE_RESPONSE_ENTITY } from './constants/care-form.constants';
import { CARE_ACCESS_ACTIONS, IN_USE_PLAN_STATUSES, PLANNABLE_RESIDENT_STATUSES } from './constants/care.constants';
import { DecideCareResponseDto } from './dto/care-journey.dto';
import { toDiagnosis, toMedication, toResponseRef } from './helpers/care-journey.mapper';
import { toResidentRef } from './helpers/care.mapper';

/** A resident's journey from pre-admission to daily care: which forms apply, their answers and the approval of changes. */
@Injectable()
export class CareJourneyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
    private readonly residents: CareResidentService,
    private readonly forms: CareFormsService,
  ) {}

  async journey(user: RequestUser, residentId: string): Promise<CareJourney> {
    const resident = await this.residents.require(user, residentId, 'clinical:view');
    const [forms, plans, activities, diagnoses, medications] = await Promise.all([
      this.formStates(resident),
      this.prisma.carePlan.findMany({ where: { organisationId: resident.organisationId, residentId }, select: { status: true } }),
      this.prisma.careActivity.count({ where: { residentId, isActive: true, carePlan: { status: { in: IN_USE_PLAN_STATUSES as never[] } } } }),
      this.prisma.residentDiagnosis.findMany({ where: { residentId }, orderBy: [{ isActive: 'desc' }, { condition: 'asc' }] }),
      this.prisma.residentMedication.findMany({ where: { residentId }, orderBy: [{ stoppedAt: { sort: 'desc', nulls: 'first' } }, { name: 'asc' }] }),
    ]);
    await this.residents.log(user, residentId, CARE_ACCESS_ACTIONS.journeyViewed);
    const can = (key: Parameters<typeof hasPermission>[1]) => hasPermission(user.access, key, resident.careHomeId);
    return {
      resident: toResidentRef(resident),
      steps: journeySteps(forms, { inUse: plans.filter((plan) => (IN_USE_PLAN_STATUSES as string[]).includes(plan.status)).length, drafts: plans.filter((plan) => plan.status === 'DRAFT').length }, activities),
      forms,
      diagnoses: diagnoses.map(toDiagnosis),
      medications: medications.map(toMedication),
      permissions: { canRecord: can('clinical:create'), canManage: can('clinical:edit'), canApprove: can('clinical:approve') },
    };
  }

  async setApplies(user: RequestUser, residentId: string, formKey: string, applies: boolean): Promise<CareJourney> {
    const resident = await this.residents.require(user, residentId, 'clinical:edit', PLANNABLE_RESIDENT_STATUSES);
    await this.requireForm(resident.organisationId, resident.careHomeId, formKey);
    await this.prisma.residentCareForm.upsert({
      where: { residentId_formKey: { residentId, formKey } },
      create: { organisationId: resident.organisationId, residentId, formKey, applies, setById: user.id },
      update: { applies, setById: user.id },
    });
    await this.residents.log(user, residentId, CARE_ACCESS_ACTIONS.formSwitched, applies ? 'switched on' : 'switched off');
    return this.journey(user, residentId);
  }

  /** Needs clinical:create only, so a carer can fill in a form without reading the rest of the record. */
  async sheet(user: RequestUser, residentId: string, formKey: string): Promise<ResidentFormSheet> {
    const resident = await this.residents.require(user, residentId, 'clinical:create', PLANNABLE_RESIDENT_STATUSES);
    const form = await this.requireForm(resident.organisationId, resident.careHomeId, formKey);
    const latest = await this.prisma.careFormResponse.findFirst({ where: { residentId, formKey, status: { in: ['PENDING', 'APPROVED'] } }, orderBy: { submittedAt: 'desc' } });
    const definition = form.publishedDefinition as unknown as CareFormDefinition;
    return { key: formKey, name: form.name, version: form.version, definition, answers: latest ? cleanAnswers(definition, latest.answers as CareFormAnswers) : {}, latest: latest ? toResponseRef(latest) : null };
  }

  /** Answers from someone who can approve take effect at once. Anyone else's wait for a manager. */
  async submit(user: RequestUser, residentId: string, formKey: string, answers: CareFormAnswers): Promise<CareResponseDetail> {
    const resident = await this.residents.require(user, residentId, 'clinical:create', PLANNABLE_RESIDENT_STATUSES);
    const form = await this.requireForm(resident.organisationId, resident.careHomeId, formKey);
    const definition = form.publishedDefinition as unknown as CareFormDefinition;
    const problems = answerProblems(definition, answers);
    if (problems.length) throw new BadRequestException(problems.join(' '));
    const approves = !form.approvalRequired || hasPermission(user.access, 'clinical:approve', resident.careHomeId);
    const approverIds = approves ? [] : await this.approversFor(form, user.id);
    const now = new Date();
    const row = await this.prisma.$transaction(async (transaction) => {
      await transaction.careFormResponse.updateMany({ where: { residentId, formKey, status: { in: approves ? ['PENDING', 'APPROVED'] : ['PENDING'] } }, data: { status: 'SUPERSEDED' } });
      return transaction.careFormResponse.create({
        data: {
          organisationId: resident.organisationId, careHomeId: resident.careHomeId, residentId, formId: form.id, formKey, formName: form.name, formVersion: form.version,
          definition: definition as never, answers: cleanAnswers(definition, answers) as never, approverIds, submittedById: user.id, submittedByName: user.name,
          ...(approves ? { status: 'APPROVED' as const, decidedById: user.id, decidedByName: user.name, decidedAt: now } : {}),
        },
      });
    });
    if (!approves) {
      const leads = approverIds.length ? approverIds : await this.residents.clinicalLeads(resident.organisationId, resident.careHomeId, user.id);
      await this.notifications.notify(resident.organisationId, leads, { type: 'care.form_approval', title: 'A completed care form is waiting for approval', body: resident.reference, link: this.link(row.id) });
    }
    await this.record(user, 'care.form.submitted', row);
    return this.detail(user, resident, row);
  }

  async response(user: RequestUser, id: string): Promise<CareResponseDetail> {
    const { row, resident } = await this.requireResponse(user, id, 'clinical:view');
    await this.residents.log(user, row.residentId, CARE_ACCESS_ACTIONS.formViewed, row.formName);
    return this.detail(user, resident, row);
  }

  async decide(user: RequestUser, id: string, dto: DecideCareResponseDto): Promise<CareResponseDetail> {
    const { row, resident } = await this.requireResponse(user, id, 'clinical:approve');
    if (row.status !== 'PENDING') throw new ConflictException('This has already been decided.');
    if (row.approverIds.length && !row.approverIds.includes(user.id) && !hasPermission(user.access, 'clinical:configure', row.careHomeId)) throw new ForbiddenException('This form is set to be approved by someone else.');
    if (row.submittedById === user.id) throw new ConflictException('A different person must approve your own answers.');
    if (dto.decision === 'REJECT' && (dto.note?.trim().length ?? 0) < 3) throw new BadRequestException('Say why it is being sent back.');
    const updated = await this.prisma.$transaction(async (transaction) => {
      if (dto.decision === 'APPROVE') await transaction.careFormResponse.updateMany({ where: { residentId: row.residentId, formKey: row.formKey, status: 'APPROVED' }, data: { status: 'SUPERSEDED' } });
      return transaction.careFormResponse.update({ where: { id }, data: { status: dto.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED', decidedById: user.id, decidedByName: user.name, decidedAt: new Date(), decisionNote: dto.note?.trim() || null } });
    });
    await this.notifications.notify(row.organisationId, [row.submittedById], { type: 'care.form_decided', title: dto.decision === 'APPROVE' ? 'A care form you completed was approved' : 'A care form you completed was sent back', body: resident.reference, link: this.link(id) });
    await this.record(user, dto.decision === 'APPROVE' ? 'care.form.approved' : 'care.form.rejected', updated);
    return this.detail(user, resident, updated);
  }

  async formStates(resident: { id: string; organisationId: string; careHomeId: string }): Promise<ResidentFormState[]> {
    const [forms, overrides, responses] = await Promise.all([
      this.forms.effective(resident.organisationId, resident.careHomeId),
      this.prisma.residentCareForm.findMany({ where: { residentId: resident.id } }),
      this.prisma.careFormResponse.findMany({ where: { residentId: resident.id, status: { not: 'SUPERSEDED' } }, orderBy: { submittedAt: 'desc' }, select: { id: true, formKey: true, status: true, submittedAt: true, submittedById: true, submittedByName: true } }),
    ]);
    const applies = new Map(overrides.map((row) => [row.formKey, row.applies]));
    return forms
      .filter((form) => form.status === 'PUBLISHED' && form.applicability !== 'STAFF')
      .sort((a, b) => a.category.sortOrder - b.category.sortOrder || a.name.localeCompare(b.name))
      .map((form) => {
        const mine = responses.filter((row) => row.formKey === form.key);
        const approved = mine.find((row) => row.status === 'APPROVED');
        return {
          key: form.key, name: form.name, categoryName: form.category.name, stage: form.stage as CareFormStage, stages: (form.stages?.length ? form.stages : [form.stage]) as CareFormStage[], applicability: form.applicability as CareFormApplicability,
          applies: applies.get(form.key) ?? form.applicability === 'EVERY_RESIDENT',
          approved: approved ? toResponseRef(approved) : null,
          latest: mine[0] ? toResponseRef(mine[0]) : null,
        };
      });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async requireForm(organisationId: string, careHomeId: string, formKey: string) {
    const form = (await this.forms.effective(organisationId, careHomeId)).find((row) => row.key === formKey);
    if (!form || form.status !== 'PUBLISHED' || form.applicability === 'STAFF') throw new NotFoundException('That form is not in use in this care home.');
    return form;
  }

  /** Who may approve a completed form: the person named on the form, the submitter's supervisor, or (empty) any clinical lead. */
  private async approversFor(form: { approverType: string; approverId: string | null }, submitterId: string): Promise<string[]> {
    if (form.approverType === 'PERSON' && form.approverId) return [form.approverId];
    if (form.approverType === 'SUPERVISOR') {
      const submitter = await this.prisma.user.findUnique({ where: { id: submitterId }, select: { reportingManagerId: true } });
      return submitter?.reportingManagerId ? [submitter.reportingManagerId] : [];
    }
    return [];
  }

  private async requireResponse(user: RequestUser, id: string, key: 'clinical:view' | 'clinical:approve') {
    const row = await this.prisma.careFormResponse.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...this.access.homeFilter(user, key) } });
    if (!row) throw new NotFoundException('Completed form not found.');
    return { row, resident: await this.residents.require(user, row.residentId, key) };
  }

  private async detail(user: RequestUser, resident: Awaited<ReturnType<CareResidentService['require']>>, row: Awaited<ReturnType<PrismaService['careFormResponse']['findFirstOrThrow']>>): Promise<CareResponseDetail> {
    const previous = row.status === 'PENDING' ? await this.prisma.careFormResponse.findFirst({ where: { residentId: row.residentId, formKey: row.formKey, status: 'APPROVED' } }) : null;
    return {
      ...toResponseRef(row),
      resident: toResidentRef(resident),
      formName: row.formName,
      formVersion: row.formVersion,
      definition: row.definition as unknown as CareFormDefinition,
      answers: row.answers as CareFormAnswers,
      previousAnswers: (previous?.answers as CareFormAnswers) ?? null,
      decidedByName: row.decidedByName,
      decidedAt: row.decidedAt?.toISOString() ?? null,
      decisionNote: row.decisionNote,
      canDecide: row.status === 'PENDING' && row.submittedById !== user.id && hasPermission(user.access, 'clinical:approve', row.careHomeId),
    };
  }

  private link(id: string): string {
    return `/care/responses/?id=${id}`;
  }

  private record(user: RequestUser, action: string, row: { id: string; careHomeId: string; formName: string }) {
    return this.auditLog.record(user, { action, entityType: CARE_RESPONSE_ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { form: row.formName } });
  }
}

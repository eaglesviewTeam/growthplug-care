import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { expiryFor, type CompetencyView, type QualificationView, type RegistrationView, type RequestUser, type StaffReviewView, type TrainingRecordView } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { TasksService } from '../tasks/tasks.service';
import { WORKFORCE_TASK_SOURCE } from './constants/workforce.constants';
import { AttachCertificateDto, BulkRecordTrainingDto, CompetencyDto, QualificationDto, RecordTrainingDto, RegistrationDto, StaffReviewDto, UpdateRegistrationDto } from './dto/workforce.dto';
import { suggestNextDue } from './helpers/review-schedule.helper';
import { toCompetencyView, toQualificationView, toRecordView, toRegistrationView, toReviewView } from './helpers/workforce.mapper';
import { WorkforcePeopleService } from './workforce-people.service';

const DAY_MS = 86_400_000;

/** Everything recorded against a person: training completions, qualifications, registrations, competencies, supervision and appraisal. */
@Injectable()
export class WorkforceRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly people: WorkforcePeopleService,
    private readonly audit: AuditService,
    private readonly tasks: TasksService,
  ) {}

  // ── training completions ──────────────────────────────────────────────────
  async recordTraining(user: RequestUser, dto: RecordTrainingDto): Promise<TrainingRecordView> {
    await this.people.require(user, 'workforce:create', dto.userId);
    const course = await this.requireCourse(user, dto.courseId);
    const completedAt = this.completionDate(dto.completedAt);
    const row = await this.prisma.trainingRecord.create({
      data: {
        organisationId: user.organisationId,
        userId: dto.userId,
        courseId: course.id,
        completedAt,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : expiryFor(completedAt, course.validityMonths),
        score: dto.score ?? null,
        externalReference: dto.externalReference?.trim() || null,
        recordedById: user.id,
      },
      include: { course: { select: { code: true, name: true } } },
    });
    await this.afterRecording([dto.userId], course.id, row.expiresAt);
    await this.audit.record(user, { action: 'workforce.training.recorded', entityType: 'TrainingRecord', entityId: row.id });
    return toRecordView(row);
  }

  async recordForMany(user: RequestUser, dto: BulkRecordTrainingDto): Promise<{ recorded: number }> {
    const userIds = [...new Set(dto.userIds)];
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, userIds);
    for (const userId of userIds) await this.people.require(user, 'workforce:create', userId);
    const course = await this.requireCourse(user, dto.courseId);
    const completedAt = this.completionDate(dto.completedAt);
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : expiryFor(completedAt, course.validityMonths);
    await this.prisma.trainingRecord.createMany({
      data: userIds.map((userId) => ({ organisationId: user.organisationId, userId, courseId: course.id, completedAt, expiresAt, score: dto.score ?? null, recordedById: user.id })),
    });
    await this.afterRecording(userIds, course.id, expiresAt);
    await this.audit.record(user, { action: 'workforce.training.recorded_bulk', entityType: 'TrainingCourse', entityId: course.id, metadata: { people: userIds.length } });
    return { recorded: userIds.length };
  }

  async attachCertificate(user: RequestUser, id: string, dto: AttachCertificateDto): Promise<TrainingRecordView> {
    const record = await this.requireRecord(user, id);
    await this.people.require(user, 'workforce:create', record.userId);
    const evidence = await this.prisma.evidence.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.evidenceId, linkedEntityType: 'TrainingRecord', linkedEntityId: id }) });
    if (!evidence) throw new BadRequestException('Upload the certificate to this training record first.');
    const row = await this.prisma.trainingRecord.update({ where: { id }, data: { certificateEvidenceId: evidence.id }, include: { course: { select: { code: true, name: true } } } });
    return toRecordView(row);
  }

  async removeTrainingRecord(user: RequestUser, id: string): Promise<void> {
    const record = await this.requireRecord(user, id);
    await this.people.require(user, 'workforce:edit', record.userId);
    await this.prisma.trainingRecord.delete({ where: { id } });
    await this.audit.record(user, { action: 'workforce.training.removed', entityType: 'TrainingRecord', entityId: id });
  }

  // ── qualifications ────────────────────────────────────────────────────────
  async addQualification(user: RequestUser, userId: string, dto: QualificationDto): Promise<QualificationView> {
    await this.people.require(user, 'workforce:create', userId);
    const row = await this.prisma.staffQualification.create({ data: { organisationId: user.organisationId, userId, title: dto.title.trim(), awardingBody: dto.awardingBody?.trim() || null, awardedAt: dto.awardedAt ? new Date(dto.awardedAt) : null } });
    await this.audit.record(user, { action: 'workforce.qualification.added', entityType: 'StaffQualification', entityId: row.id });
    return toQualificationView(row);
  }

  async removeQualification(user: RequestUser, userId: string, id: string): Promise<void> {
    await this.people.require(user, 'workforce:edit', userId);
    await this.removeOwned(this.prisma.staffQualification, user, userId, id);
    await this.audit.record(user, { action: 'workforce.qualification.removed', entityType: 'StaffQualification', entityId: id });
  }

  // ── professional registration ─────────────────────────────────────────────
  async addRegistration(user: RequestUser, userId: string, dto: RegistrationDto): Promise<RegistrationView> {
    await this.people.require(user, 'workforce:create', userId);
    const row = await this.prisma.staffRegistration.create({
      data: { organisationId: user.organisationId, userId, body: dto.body.trim(), registrationNumber: dto.registrationNumber.trim(), registeredAt: dto.registeredAt ? new Date(dto.registeredAt) : null, expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null, lastCheckedAt: dto.lastCheckedAt ? new Date(dto.lastCheckedAt) : null },
    });
    await this.audit.record(user, { action: 'workforce.registration.added', entityType: 'StaffRegistration', entityId: row.id });
    return toRegistrationView(row, startOfUtcDay());
  }

  async updateRegistration(user: RequestUser, userId: string, id: string, dto: UpdateRegistrationDto): Promise<RegistrationView> {
    await this.people.require(user, 'workforce:edit', userId);
    if (!(await this.prisma.staffRegistration.count({ where: scopeToOrganisation(user.organisationId, { id, userId }) }))) throw new NotFoundException('That registration was not found.');
    const row = await this.prisma.staffRegistration.update({
      where: { id },
      data: { registrationNumber: dto.registrationNumber?.trim(), expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined, lastCheckedAt: dto.lastCheckedAt ? new Date(dto.lastCheckedAt) : undefined },
    });
    await this.audit.record(user, { action: 'workforce.registration.updated', entityType: 'StaffRegistration', entityId: id });
    return toRegistrationView(row, startOfUtcDay());
  }

  async removeRegistration(user: RequestUser, userId: string, id: string): Promise<void> {
    await this.people.require(user, 'workforce:edit', userId);
    await this.removeOwned(this.prisma.staffRegistration, user, userId, id);
    await this.audit.record(user, { action: 'workforce.registration.removed', entityType: 'StaffRegistration', entityId: id });
  }

  // ── competencies ──────────────────────────────────────────────────────────
  async addCompetency(user: RequestUser, userId: string, dto: CompetencyDto): Promise<CompetencyView> {
    await this.people.require(user, 'workforce:create', userId);
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.assessorId]);
    const row = await this.prisma.staffCompetency.create({
      data: { organisationId: user.organisationId, userId, competency: dto.competency.trim(), assessedAt: new Date(dto.assessedAt), assessorId: dto.assessorId ?? user.id, isCompetent: dto.isCompetent ?? true, nextDueAt: dto.nextDueAt ? new Date(dto.nextDueAt) : null, notes: dto.notes?.trim() || null },
    });
    await this.audit.record(user, { action: 'workforce.competency.recorded', entityType: 'StaffCompetency', entityId: row.id });
    const assessor = row.assessorId ? await this.prisma.user.findFirst({ where: { id: row.assessorId }, select: { displayName: true } }) : null;
    return toCompetencyView(row, assessor?.displayName ?? null, startOfUtcDay());
  }

  async removeCompetency(user: RequestUser, userId: string, id: string): Promise<void> {
    await this.people.require(user, 'workforce:edit', userId);
    await this.removeOwned(this.prisma.staffCompetency, user, userId, id);
    await this.audit.record(user, { action: 'workforce.competency.removed', entityType: 'StaffCompetency', entityId: id });
  }

  // ── supervision and appraisal ─────────────────────────────────────────────
  async addReview(user: RequestUser, userId: string, dto: StaffReviewDto): Promise<StaffReviewView> {
    await this.people.require(user, 'workforce:create', userId);
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.conductedById]);
    const occurredAt = new Date(dto.occurredAt);
    const type = dto.type as 'SUPERVISION' | 'APPRAISAL';
    const row = await this.prisma.staffReview.create({
      data: { organisationId: user.organisationId, userId, type, occurredAt, nextDueAt: dto.nextDueAt ? new Date(dto.nextDueAt) : suggestNextDue(type, occurredAt), conductedById: dto.conductedById ?? user.id, notes: dto.notes?.trim() || null },
    });
    await this.audit.record(user, { action: `workforce.${type.toLowerCase()}.recorded`, entityType: 'StaffReview', entityId: row.id });
    const conductor = row.conductedById ? await this.prisma.user.findFirst({ where: { id: row.conductedById }, select: { displayName: true } }) : null;
    return toReviewView(row, conductor?.displayName ?? null);
  }

  async removeReview(user: RequestUser, userId: string, id: string): Promise<void> {
    await this.people.require(user, 'workforce:edit', userId);
    await this.removeOwned(this.prisma.staffReview, user, userId, id);
    await this.audit.record(user, { action: 'workforce.review.removed', entityType: 'StaffReview', entityId: id });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** A new completion settles the reminder task for that person and course, unless it has already lapsed. */
  private async afterRecording(userIds: string[], courseId: string, expiresAt: Date | null): Promise<void> {
    if (expiresAt && expiresAt < startOfUtcDay()) return;
    for (const userId of userIds) await this.tasks.completeForSource(WORKFORCE_TASK_SOURCE, `${userId}:${courseId}`, 'TRAINING');
  }

  private completionDate(value: string): Date {
    const date = new Date(value);
    if (date.getTime() > Date.now() + DAY_MS) throw new BadRequestException('A completion date cannot be in the future.');
    return date;
  }

  private async requireCourse(user: RequestUser, id: string) {
    const course = await this.prisma.trainingCourse.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!course) throw new BadRequestException('That course does not exist.');
    return course;
  }

  private async requireRecord(user: RequestUser, id: string) {
    const record = await this.prisma.trainingRecord.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!record) throw new NotFoundException('That training record was not found.');
    return record;
  }

  private async removeOwned(delegate: { count(args: object): Promise<number>; update(args: object): Promise<unknown> }, user: RequestUser, userId: string, id: string): Promise<void> {
    if (!(await delegate.count({ where: scopeToOrganisation(user.organisationId, { id, userId }) }))) throw new NotFoundException('That record was not found.');
    await delegate.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}

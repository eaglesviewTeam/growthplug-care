import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  ASSESSMENT_DEFINITIONS,
  ASSESSMENT_TOOL_NOTICE,
  ASSESSMENT_TYPES,
  applyAssessmentWording,
  assessmentAnswerProblems,
  nextAssessmentDue,
  trimAssessmentWording,
  type AssessmentWording,
  scoreAssessment,
  type AssessmentDefinition,
  type AssessmentDetail,
  type AssessmentSummary,
  type AssessmentType,
  type CarePlanDomain,
  type Paginated,
  type RequestUser,
  type RiskLevel,
} from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { CareAssessmentWordingService } from './care-assessment-wording.service';
import { CareResidentService } from './care-resident.service';
import { CareScopeService } from './care-scope.service';
import { CARE_ACCESS_ACTIONS, FUTURE_TOLERANCE_MINUTES, IN_USE_PLAN_STATUSES, PLANNABLE_RESIDENT_STATUSES } from './constants/care.constants';
import { ListAssessmentsDto, RecordAssessmentDto } from './dto/care-assessment.dto';
import { ASSESSMENT_INCLUDE, readAnswers, toAssessmentSummary } from './helpers/care.mapper';

const ASSESSMENT_ENTITY = 'ResidentAssessment';
const HIGH_LEVELS: RiskLevel[] = ['HIGH', 'CRITICAL'];

/** The words an assessment was answered with, kept with it so renaming an option later never changes an old record. Null when the built-in words were used. */
function wordingUsed(type: AssessmentType, used: AssessmentDefinition): AssessmentWording | null {
  const base = ASSESSMENT_DEFINITIONS[type];
  return trimAssessmentWording(base, { description: used.description, questions: Object.fromEntries(used.questions.map((question) => [question.id, { label: question.label, options: question.options.map((option) => option.label) }])) });
}

/** Recording and reading resident assessments. The tools are simplified prompts, not validated clinical instruments. */
@Injectable()
export class CareAssessmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
    private readonly residents: CareResidentService,
    private readonly scope: CareScopeService,
    private readonly wording: CareAssessmentWordingService,
  ) {}

  /** The question sets, in the home's own words. */
  async definitions(user: RequestUser): Promise<{ notice: string; types: AssessmentDefinition[] }> {
    return { notice: ASSESSMENT_TOOL_NOTICE, types: await this.wording.definitions(user.organisationId as string) };
  }

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListAssessmentsDto): Promise<Paginated<AssessmentSummary>> {
    const now = new Date();
    const where = {
      ...scopeToOrganisation(user.organisationId, {}),
      ...this.access.homeFilter(user, 'clinical:view'),
      ...(await this.scope.records(user)),
      ...enumFilter(query.type, ASSESSMENT_TYPES, 'type'),
      ...(query.residentId ? { residentId: query.residentId } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.riskLevel ? { riskLevel: query.riskLevel as never } : {}),
    };
    if (query.overdue === 'true') {
      // Overdue means the newest assessment of its kind is past its date, so it is judged after finding the newest ones.
      const latest = await this.latest(where);
      const today = startOfUtcDay(now);
      const overdue = latest.filter((row) => row.nextDueAt && row.nextDueAt < today).sort((a, b) => (a.nextDueAt as Date).getTime() - (b.nextDueAt as Date).getTime());
      const page = overdue.slice(query.skip, query.skip + query.limit);
      const names = await this.residents.userNames(page.map((row) => row.assessorId));
      return Pagination.of(page.map((row) => toAssessmentSummary(row, names, now)), overdue.length, query) as unknown as Paginated<AssessmentSummary>;
    }
    const [rows, total] = await Promise.all([
      this.prisma.residentAssessment.findMany({ where, include: ASSESSMENT_INCLUDE, orderBy: [{ assessedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.residentAssessment.count({ where }),
    ]);
    const names = await this.residents.userNames(rows.map((row) => row.assessorId));
    return Pagination.of(rows.map((row) => toAssessmentSummary(row, names, now)), total, query) as unknown as Paginated<AssessmentSummary>;
  }

  async get(user: RequestUser, id: string): Promise<AssessmentDetail> {
    const row = await this.prisma.residentAssessment.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), ...this.access.homeFilter(user, 'clinical:view'), ...(await this.scope.records(user)) }, include: ASSESSMENT_INCLUDE });
    if (!row) throw new NotFoundException('Assessment not found.');
    await this.residents.log(user, row.residentId, CARE_ACCESS_ACTIONS.assessmentViewed, row.type);
    return this.detail(row);
  }

  /** The newest assessment of each kind per resident, for the given where clause. */
  latest(where: object) {
    return this.prisma.residentAssessment.findMany({ where, distinct: ['residentId', 'type'], orderBy: [{ residentId: 'asc' }, { type: 'asc' }, { assessedAt: 'desc' }], include: ASSESSMENT_INCLUDE });
  }

  // ── recording ─────────────────────────────────────────────────────────────
  /** Needs clinical:create only. The result is built from what was saved, so the person need not be able to read assessments back. */
  async record(user: RequestUser, dto: RecordAssessmentDto): Promise<AssessmentDetail> {
    const resident = await this.residents.require(user, dto.residentId, 'clinical:create', PLANNABLE_RESIDENT_STATUSES);
    const type = dto.type as AssessmentType;
    const definition = await this.wording.definition(user.organisationId as string, type);
    const assessedAt = dto.assessedAt ? new Date(dto.assessedAt) : new Date();
    if (Number.isNaN(assessedAt.getTime()) || assessedAt.getTime() > Date.now() + FUTURE_TOLERANCE_MINUTES * 60_000) throw new BadRequestException('The assessment date cannot be in the future.');

    let score: number | null = null;
    let riskLevel: RiskLevel;
    if (definition.freeForm) {
      if (!dto.riskLevel) throw new BadRequestException('Choose the level you found.');
      if ((dto.outcome?.trim().length ?? 0) < 3) throw new BadRequestException('Write down what you found.');
      riskLevel = dto.riskLevel as RiskLevel;
    } else {
      const problems = assessmentAnswerProblems(definition, dto.answers ?? {});
      if (problems.length) throw new BadRequestException(problems.join(' '));
      const result = scoreAssessment(definition, dto.answers ?? {});
      score = result.score;
      riskLevel = result.riskLevel as RiskLevel;
    }
    const row = await this.prisma.residentAssessment.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: resident.careHomeId,
        residentId: resident.id,
        type,
        assessedAt,
        assessorId: user.id,
        score,
        riskLevel,
        answers: { answers: definition.freeForm ? {} : dto.answers ?? {}, notes: dto.notes?.trim() ?? null, ...(wordingUsed(type, definition) ? { wording: wordingUsed(type, definition) } : {}) } as never,
        outcome: dto.outcome?.trim() ?? null,
        nextDueAt: nextAssessmentDue(definition, riskLevel, assessedAt),
        createdBy: CreatorHelper.resolve(user),
      },
      include: ASSESSMENT_INCLUDE,
    });
    if (HIGH_LEVELS.includes(riskLevel)) {
      const leads = await this.residents.clinicalLeads(user.organisationId, resident.careHomeId, user.id);
      await this.notifications.notify(user.organisationId, leads, { type: 'care.assessment_high', title: 'An assessment result needs attention', body: resident.reference, link: `/care/residents/detail/?id=${resident.id}` });
    }
    await this.auditLog.record(user, { action: 'care.assessment.recorded', entityType: ASSESSMENT_ENTITY, entityId: row.id, careHomeId: resident.careHomeId, metadata: { type, riskLevel } });
    await this.residents.log(user, resident.id, CARE_ACCESS_ACTIONS.assessmentRecorded, type);
    return this.detail(row);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  async detail(row: any): Promise<AssessmentDetail> {
    const names = await this.residents.userNames([row.assessorId]);
    const type = row.type as AssessmentType;
    // The words the assessment was answered with. Older records have none stored, so they keep the built-in words.
    const { answers, notes, wording } = readAnswers(row.answers);
    const definition = applyAssessmentWording(ASSESSMENT_DEFINITIONS[type], wording);
    const high = HIGH_LEVELS.includes(row.riskLevel);
    const domain: CarePlanDomain | null = high ? definition.carePlanDomain : null;
    const inUse = domain
      ? await this.prisma.carePlan.count({ where: { residentId: row.residentId, domain, status: { in: IN_USE_PLAN_STATUSES as never[] } } })
      : 0;
    return {
      ...toAssessmentSummary(row, names),
      answers: definition.freeForm ? [] : scoreAssessment(definition, answers).answered,
      notes,
      suggestedCarePlanDomain: domain,
      hasActivePlanForDomain: inUse > 0,
    };
  }
}

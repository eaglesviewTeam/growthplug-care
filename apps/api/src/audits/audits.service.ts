import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { nextReviewDate, startOfUtcDay } from '@growthplug-care/shared-utils';
import { hasPermission, visibleQuestionIds, type AuditDetail, type AuditEvidenceUrl, type AuditFindingView, type AuditSummary, type LinkedActionView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditRoleHoldersService } from './audit-role-holders.service';
import { ActionRaisingService } from '../actions/action-raising.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import { AUDIT_ENTITY, CONDUCTABLE_STATUSES, FINDING_TITLE_LENGTH, OPEN_AUDIT_STATUSES, RETURNED_AUDIT_DUE_DAYS } from './constants/audit.constants';
import { CancelAuditDto, DecideAuditDto, FollowUpAuditDto, ListAuditsDto, SaveAnswersDto, ScheduleAuditDto, UpdateAuditDto } from './dto/audit.dto';
import { renderAuditReport, sectionScores } from './report/audit-report.helper';
import { assertValidAnswer, hasAnswer } from './helpers/audit-answer-validation.helper';
import { computeAuditScore, isScored, scoreAnswer } from './helpers/audit-scoring.helper';
import { TEMPLATE_TREE, toAuditSummary, toSections } from './helpers/audit.mapper';
import { AUDIT_STATUSES } from '@growthplug-care/shared-types';

const SUMMARY_INCLUDE = {
  template: { select: { name: true } },
  careHome: { select: { name: true } },
  auditor: { select: { displayName: true } },
  _count: { select: { findings: true } },
} as const;

/** Scheduling, carrying out, scoring and signing off audits. */
@Injectable()
export class AuditsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly actionRaising: ActionRaisingService,
    private readonly roleHolders: AuditRoleHoldersService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListAuditsDto): Promise<Paginated<AuditSummary>> {
    const today = startOfUtcDay();
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, AUDIT_STATUSES, 'status'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.auditorId ? { auditorId: query.auditorId } : {}),
      ...(query.templateId ? { templateId: query.templateId } : {}),
      ...(query.auditType ? { auditType: query.auditType } : {}),
      ...(query.mine === 'true' ? { auditorId: user.id } : {}),
      ...(query.overdue === 'true' ? { status: { in: ['SCHEDULED', 'IN_PROGRESS', 'RETURNED'] as never[] }, dueDate: { lt: today } } : {}),
      ...searchFilter(query.search, ['title', 'reference']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.audit.findMany({ where, include: SUMMARY_INCLUDE, orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.audit.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => toAuditSummary(row, today)), total, query) as unknown as Paginated<AuditSummary>;
  }

  async get(user: RequestUser, id: string): Promise<AuditDetail> {
    const today = startOfUtcDay();
    const row = await this.prisma.audit.findFirst({
      where: { ...this.visibleTo(user), id },
      include: { ...SUMMARY_INCLUDE, answers: true, findings: { orderBy: { createdAt: 'asc' } }, template: { include: TEMPLATE_TREE } },
    });
    if (!row) throw new NotFoundException('Audit not found.');
    const linkedActions = await this.prisma.correctiveAction.findMany({ where: { organisationId: user.organisationId, sourceType: 'AUDIT_FINDING', sourceId: { in: row.findings.map((finding) => finding.id) } }, select: { id: true, reference: true, status: true, sourceId: true }, orderBy: { createdAt: 'asc' } });
    const actionsByFinding = new Map<string, LinkedActionView[]>();
    for (const action of linkedActions) actionsByFinding.set(action.sourceId, [...(actionsByFinding.get(action.sourceId) ?? []), { id: action.id, reference: action.reference, status: action.status }]);
    const [previous, followUps] = await Promise.all([
      row.retakeOfId ? this.prisma.audit.findFirst({ where: { ...this.visibleTo(user), id: row.retakeOfId }, select: { id: true, reference: true, title: true } }) : null,
      this.prisma.audit.findMany({ where: { ...this.visibleTo(user), retakeOfId: row.id }, select: { id: true, reference: true, status: true, scheduledDate: true }, orderBy: { scheduledDate: 'asc' } }),
    ]);
    const followsAudit = previous ? { id: previous.id, reference: previous.reference, title: previous.title } : null;
    const approver = row.approvedById ? await this.prisma.user.findFirst({ where: { id: row.approvedById }, select: { displayName: true } }) : null;
    const status = row.status;
    return {
      ...toAuditSummary(row, today),
      scope: row.scope,
      instructions: row.instructions,
      passMark: row.template.passMark,
      startedAt: row.startedAt?.toISOString() ?? null,
      submittedAt: row.submittedAt?.toISOString() ?? null,
      approvedByName: approver?.displayName ?? null,
      approvedAt: row.approvedAt?.toISOString() ?? null,
      decisionComments: row.decisionComments,
      sections: toSections(row.template.sections),
      answers: row.answers.map((answer) => ({ questionId: answer.questionId, value: answer.value, score: answer.score, comment: answer.comment, evidenceIds: answer.evidenceIds, evidenceUrls: (answer.evidenceUrls ?? []) as unknown as AuditEvidenceUrl[] })),
      findings: row.findings.map((finding) => this.findingView(finding, actionsByFinding.get(finding.id) ?? [])),
      followsAudit,
      followUps: followUps.map((entry) => ({ id: entry.id, reference: entry.reference, status: entry.status, scheduledDate: entry.scheduledDate.toISOString() })),
      permissions: {
        canConduct: (CONDUCTABLE_STATUSES as readonly string[]).includes(status) && this.canConduct(user, row),
        canDecide: status === 'SUBMITTED' && row.auditorId !== user.id && hasPermission(user.access, 'audit:approve', row.careHomeId),
        canManage: (OPEN_AUDIT_STATUSES as readonly string[]).includes(status) && hasPermission(user.access, 'audit:edit', row.careHomeId),
        canRetake: ['SUBMITTED', 'APPROVED'].includes(status) && row.result === 'FAIL' && hasPermission(user.access, 'audit:create', row.careHomeId),
        canScheduleNext: status === 'APPROVED' && row.result === 'PASS' && hasPermission(user.access, 'audit:create', row.careHomeId),
      },
    };
  }

  /** Counts for the dashboard, limited to homes the user may see. */
  async stats(user: RequestUser, homeIds: string[]) {
    const today = startOfUtcDay();
    const base = { ...this.visibleTo(user), careHomeId: { in: homeIds } };
    const [scheduled, inProgress, overdue, awaitingReview, failed, openFindings] = await Promise.all([
      this.prisma.audit.count({ where: { ...base, status: 'SCHEDULED' } }),
      this.prisma.audit.count({ where: { ...base, status: { in: ['IN_PROGRESS', 'RETURNED'] } } }),
      this.prisma.audit.count({ where: { ...base, status: { in: ['SCHEDULED', 'IN_PROGRESS', 'RETURNED'] }, dueDate: { lt: today } } }),
      this.prisma.audit.count({ where: { ...base, status: 'SUBMITTED' } }),
      this.prisma.audit.count({ where: { ...base, status: 'APPROVED', result: 'FAIL' } }),
      this.prisma.auditFinding.count({ where: { organisationId: user.organisationId, careHomeId: { in: homeIds } } }),
    ]);
    return { scheduled, inProgress, overdue, awaitingReview, failed, openFindings };
  }

  // ── scheduling ────────────────────────────────────────────────────────────
  async schedule(user: RequestUser, dto: ScheduleAuditDto): Promise<AuditSummary[]> {
    const scheduledDate = new Date(dto.scheduledDate);
    const dueDate = new Date(dto.dueDate);
    if (dueDate < scheduledDate) throw new BadRequestException('The due date cannot be before the start date.');
    const template = await this.prisma.auditTemplate.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.templateId }) });
    if (!template || template.status !== 'PUBLISHED') throw new BadRequestException('Choose a published template.');
    const homes = await this.prisma.careHome.findMany({ where: scopeToOrganisation(user.organisationId, { id: { in: dto.careHomeIds } }), select: { id: true } });
    if (homes.length !== new Set(dto.careHomeIds).size) throw new BadRequestException('One of the selected care homes does not exist.');
    if (template.auditType !== 'ANY' && dto.auditType && template.auditType !== dto.auditType) throw new BadRequestException('That template is for a different type of audit.');
    if (dto.auditType === 'EXTERNAL' && !dto.externalBody?.trim()) throw new BadRequestException('Name the organisation carrying out the external audit.');
    const auditors = await this.auditorsFor(user, dto, homes.map((home) => home.id));
    for (const home of homes) {
      this.access.assertHome(user, 'audit:create', home.id);
      if (!dto.auditorRoleId) await this.assertAuditorCan(user.organisationId, auditors.get(home.id) as string, home.id);
    }
    if (dto.leadId) await this.assertPerson(user.organisationId, dto.leadId);

    const created: string[] = [];
    for (const home of homes) {
      const audit = await this.createAudit(user, { ...dto, auditorId: auditors.get(home.id) as string, templateName: template.name, careHomeId: home.id, scheduledDate, dueDate });
      created.push(audit.id);
    }
    await this.auditLog.record(user, { action: 'audit.scheduled', entityType: 'Audit', metadata: { count: created.length, template: template.code } });
    const rows = await this.prisma.audit.findMany({ where: { id: { in: created } }, include: SUMMARY_INCLUDE });
    const today = startOfUtcDay();
    return rows.map((row) => toAuditSummary(row, today));
  }

  async update(user: RequestUser, id: string, dto: UpdateAuditDto): Promise<AuditDetail> {
    const audit = await this.requireRow(user, id);
    this.access.assertHome(user, 'audit:edit', audit.careHomeId);
    if (!(OPEN_AUDIT_STATUSES as readonly string[]).includes(audit.status)) throw new ConflictException('This audit is closed and cannot be changed.');
    if (dto.auditorId && dto.auditorId !== audit.auditorId) {
      this.access.assertHome(user, 'audit:assign', audit.careHomeId);
      await this.assertAuditorCan(user.organisationId, dto.auditorId, audit.careHomeId);
    }
    if (dto.leadId) await this.assertPerson(user.organisationId, dto.leadId);
    await this.prisma.audit.update({
      where: { id },
      data: {
        auditorId: dto.auditorId,
        leadId: dto.leadId,
        scheduledDate: dto.scheduledDate ? new Date(dto.scheduledDate) : undefined,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        instructions: dto.instructions,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.prisma.task.updateMany({
      where: { sourceType: AUDIT_ENTITY, sourceId: id, type: 'AUDIT', status: { in: ['OPEN', 'IN_PROGRESS'] } },
      data: { assigneeId: dto.auditorId, dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined },
    });
    if (dto.auditorId && dto.auditorId !== audit.auditorId) {
      await this.notifications.notify(user.organisationId, [dto.auditorId], { type: 'audit.assigned', title: 'An audit was assigned to you', body: audit.title, link: `/audits/detail/?id=${id}` });
    }
    await this.auditLog.record(user, { action: 'audit.updated', entityType: 'Audit', entityId: id, careHomeId: audit.careHomeId });
    return this.get(user, id);
  }

  async cancel(user: RequestUser, id: string, dto: CancelAuditDto): Promise<AuditDetail> {
    const audit = await this.requireRow(user, id);
    this.access.assertHome(user, 'audit:edit', audit.careHomeId);
    if (!(OPEN_AUDIT_STATUSES as readonly string[]).includes(audit.status)) throw new ConflictException('This audit is already closed.');
    await this.prisma.audit.update({ where: { id }, data: { status: 'CANCELLED', decisionComments: dto.reason, updatedBy: CreatorHelper.resolve(user) } });
    await this.prisma.task.updateMany({ where: { sourceType: AUDIT_ENTITY, sourceId: id, status: { in: ['OPEN', 'IN_PROGRESS'] } }, data: { status: 'CANCELLED' } });
    await this.activity.add(user, user.organisationId, AUDIT_ENTITY, id, `Audit cancelled: ${dto.reason}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'audit.cancelled', entityType: 'Audit', entityId: id, careHomeId: audit.careHomeId });
    return this.get(user, id);
  }

  // ── carrying out ──────────────────────────────────────────────────────────
  async saveAnswers(user: RequestUser, id: string, dto: SaveAnswersDto): Promise<AuditDetail> {
    const audit = await this.requireConductable(user, id);
    const questions = await this.questionsOf(audit.templateId);
    for (const answer of dto.answers) {
      const question = questions.get(answer.questionId);
      if (!question) throw new BadRequestException('One of the answers is for a question that is not on this audit.');
      assertValidAnswer(question, answer.value);
      await this.assertEvidenceUsable(user, id, audit.careHomeId, answer.evidenceIds);
    }
    await this.prisma.$transaction([
      ...dto.answers.map((answer) => {
        const question = questions.get(answer.questionId);
        const data = {
          value: answer.value === '' ? null : (answer.value ?? null),
          score: scoreAnswer(question, answer.value),
          comment: answer.comment?.trim() || null,
          evidenceIds: answer.evidenceIds ?? [],
          evidenceUrls: (answer.evidenceUrls ?? []).map((link) => ({ title: link.title.trim(), url: link.url.trim() })) as never,
        };
        return this.prisma.auditAnswer.upsert({ where: { auditId_questionId: { auditId: id, questionId: answer.questionId } }, create: { auditId: id, questionId: answer.questionId, ...data }, update: data });
      }),
      this.prisma.audit.update({
        where: { id },
        data: { status: audit.status === 'SCHEDULED' ? 'IN_PROGRESS' : audit.status, startedAt: audit.startedAt ?? new Date() },
      }),
    ]);
    return this.get(user, id);
  }

  async submit(user: RequestUser, id: string, dto: SaveAnswersDto): Promise<AuditDetail> {
    if (dto.answers?.length) await this.saveAnswers(user, id, dto);
    const audit = await this.requireConductable(user, id);
    const template = await this.prisma.auditTemplate.findFirstOrThrow({ where: { id: audit.templateId }, include: TEMPLATE_TREE });
    const everyQuestion = template.sections.flatMap((section) => section.questions);
    const answers = await this.prisma.auditAnswer.findMany({ where: { auditId: id } });
    const byQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
    // Questions hidden by an earlier answer were never asked: they are not required, scored or raised as findings.
    const shown = visibleQuestionIds(
      everyQuestion.map((question) => ({ id: question.id, answerType: question.answerType, visibleWhen: question.visibleWhenQuestionId && question.visibleWhenValue ? { questionId: question.visibleWhenQuestionId, value: question.visibleWhenValue } : null })),
      (questionId) => byQuestion.get(questionId)?.value,
    );
    const questions = everyQuestion.filter((question) => shown.has(question.id));
    const hiddenIds = everyQuestion.filter((question) => !shown.has(question.id)).map((question) => question.id);

    const problems: string[] = [];
    for (const question of questions) {
      const answer = byQuestion.get(question.id);
      if (question.required && !hasAnswer(question, answer)) problems.push(`Answer: ${question.text}`);
      if (!answer) continue;
      const missed = answer.score !== null && answer.score < 1;
      if (missed && question.commentRequiredOnFail && !answer.comment) problems.push(`Add a comment: ${question.text}`);
      if (question.evidenceRequired && hasAnswer(question, answer) && answer.value !== 'NA' && !answer.evidenceIds.length && !((answer.evidenceUrls ?? []) as unknown[]).length) problems.push(`Attach evidence: ${question.text}`);
    }
    if (problems.length) throw new BadRequestException({ message: `${problems.length} thing${problems.length === 1 ? '' : 's'} still need attention: ${problems.slice(0, 3).join('; ')}${problems.length > 3 ? '…' : ''}`, problems });

    const result = computeAuditScore(questions as never, answers, template.passMark);
    const findingDrafts = questions.filter((question) => question.triggersFinding && isScored(question as never) && (byQuestion.get(question.id)?.score ?? 1) < 1);
    const references: string[] = [];
    for (let index = 0; index < findingDrafts.length; index++) references.push(await this.references.next(user.organisationId, 'FND'));

    await this.prisma.$transaction([
      this.prisma.auditAnswer.deleteMany({ where: { auditId: id, questionId: { in: hiddenIds } } }),
      this.prisma.auditFinding.deleteMany({ where: { auditId: id } }),
      this.prisma.auditFinding.createMany({
        data: findingDrafts.map((question, index) => {
          const answer = byQuestion.get(question.id);
          return {
            organisationId: user.organisationId,
            auditId: id,
            questionId: question.id,
            careHomeId: audit.careHomeId,
            reference: references[index],
            title: question.text.slice(0, FINDING_TITLE_LENGTH),
            description: answer.comment,
            severity: question.isCritical ? ('CRITICAL' as const) : (answer.score ?? 0) === 0 ? ('HIGH' as const) : ('MEDIUM' as const),
          };
        }),
      }),
      this.prisma.audit.update({
        where: { id },
        data: { status: 'SUBMITTED', submittedAt: new Date(), score: result.score, result: result.result, criticalFailures: result.criticalFailures, updatedBy: CreatorHelper.resolve(user) },
      }),
    ]);
    await this.tasks.completeForSource(AUDIT_ENTITY, id, 'AUDIT');
    const approvers = (await this.access.usersWithPermission(user.organisationId, 'audit:approve', audit.careHomeId)).filter((approverId) => approverId !== audit.auditorId);
    await this.notifications.notify(user.organisationId, approvers, { type: 'audit.review.requested', title: 'An audit needs your review', body: `${audit.title} – ${result.score}%`, link: `/audits/detail/?id=${id}` });
    await this.activity.add(user, user.organisationId, AUDIT_ENTITY, id, `Audit submitted: ${result.score}% (${result.result.toLowerCase()})`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'audit.submitted', entityType: 'Audit', entityId: id, careHomeId: audit.careHomeId, metadata: { score: result.score, findings: findingDrafts.length } });
    return this.get(user, id);
  }

  async approve(user: RequestUser, id: string, dto: DecideAuditDto): Promise<AuditDetail> {
    const audit = await this.requireDecidable(user, id);
    await this.prisma.audit.update({ where: { id }, data: { status: 'APPROVED', approvedById: user.id, approvedAt: new Date(), decisionComments: dto.comments?.trim() } });
    const next = nextReviewDate(audit.scheduledDate, audit.frequency);
    if (next) await this.scheduleNext(user, audit, next);
    // The findings are now confirmed, so each gets a corrective action for the home to own.
    const raised = await this.actionRaising.raiseForApprovedAudit(user, id);
    await this.notifications.notify(user.organisationId, [audit.auditorId], { type: 'audit.approved', title: 'Your audit was approved', body: audit.title, link: `/audits/detail/?id=${id}` });
    await this.activity.add(user, user.organisationId, AUDIT_ENTITY, id, 'Audit approved', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'audit.approved', entityType: 'Audit', entityId: id, careHomeId: audit.careHomeId, metadata: { actionsRaised: raised } });
    return this.get(user, id);
  }

  async returnAudit(user: RequestUser, id: string, dto: DecideAuditDto): Promise<AuditDetail> {
    if (!dto.comments?.trim()) throw new BadRequestException('Explain what needs to change.');
    const audit = await this.requireDecidable(user, id);
    await this.prisma.audit.update({ where: { id }, data: { status: 'RETURNED', decisionComments: dto.comments.trim(), score: null, result: null } });
    await this.prisma.auditFinding.deleteMany({ where: { auditId: id } });
    const due = startOfUtcDay();
    due.setUTCDate(due.getUTCDate() + RETURNED_AUDIT_DUE_DAYS);
    await this.tasks.createRecord(user.organisationId, { type: 'AUDIT', title: `Audit returned: ${audit.title}`, description: dto.comments.trim(), careHomeId: audit.careHomeId, assigneeId: audit.auditorId, dueDate: due, sourceType: AUDIT_ENTITY, sourceId: id });
    await this.notifications.notify(user.organisationId, [audit.auditorId], { type: 'audit.returned', title: 'Your audit was sent back', body: audit.title, link: `/audits/detail/?id=${id}` });
    await this.activity.add(user, user.organisationId, AUDIT_ENTITY, id, `Audit returned: ${dto.comments.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'audit.returned', entityType: 'Audit', entityId: id, careHomeId: audit.careHomeId });
    return this.get(user, id);
  }

  /** The signed-off audit as a PDF. Only audits that have been submitted carry a score worth reporting. */
  async report(user: RequestUser, id: string): Promise<{ fileName: string; content: Buffer }> {
    const detail = await this.get(user, id);
    if (!['SUBMITTED', 'APPROVED'].includes(detail.status)) throw new ConflictException('A report is available once the audit has been submitted.');
    const [organisation, files] = await Promise.all([
      this.prisma.organisation.findFirstOrThrow({ where: { id: user.organisationId }, select: { legalName: true, tradingName: true } }),
      this.prisma.evidence.findMany({ where: { organisationId: user.organisationId, id: { in: detail.answers.flatMap((answer) => answer.evidenceIds) } }, select: { id: true, fileName: true } }),
    ]);
    const content = await renderAuditReport({ organisationName: organisation.tradingName ?? organisation.legalName, detail, sectionScores: sectionScores(detail), fileNames: new Map(files.map((file) => [file.id, file.fileName])), generatedAt: new Date() });
    await this.auditLog.record(user, { action: 'audit.report.exported', entityType: 'Audit', entityId: id, careHomeId: detail.careHomeId });
    return { fileName: `${detail.reference}-audit-report.pdf`, content };
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, AUDIT_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, AUDIT_ENTITY, id, body);
    return this.activity.list(user.organisationId, AUDIT_ENTITY, id);
  }

  // ── internals ─────────────────────────────────────────────────────────────
  private async createAudit(user: RequestUser, input: Omit<ScheduleAuditDto, 'scheduledDate' | 'dueDate'> & { templateName: string; careHomeId: string; scheduledDate: Date; dueDate: Date }) {
    const reference = await this.references.next(user.organisationId, 'AUD');
    const audit = await this.prisma.audit.create({
      data: {
        organisationId: user.organisationId,
        reference,
        title: input.title?.trim() || input.templateName,
        templateId: input.templateId,
        careHomeId: input.careHomeId,
        auditorId: input.auditorId,
        leadId: input.leadId,
        scheduledDate: input.scheduledDate,
        dueDate: input.dueDate,
        frequency: (input.frequency ?? 'AD_HOC') as never,
        priority: (input.priority ?? 'MEDIUM') as never,
        scope: input.scope,
        instructions: input.instructions,
        auditType: input.auditType ?? 'INTERNAL',
        externalBody: input.externalBody?.trim() || null,
        externalContact: input.externalContact?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.tasks.createRecord(user.organisationId, { type: 'AUDIT', title: `Audit: ${audit.title}`, description: reference, careHomeId: audit.careHomeId, assigneeId: audit.auditorId, dueDate: audit.dueDate, sourceType: AUDIT_ENTITY, sourceId: audit.id }, user);
    await this.notifications.notify(user.organisationId, [audit.auditorId], { type: 'audit.assigned', title: 'An audit was assigned to you', body: audit.title, link: `/audits/detail/?id=${audit.id}` });
    return audit;
  }

  /** Recurring audits schedule their successor once the current one is approved. */
  private async scheduleNext(user: RequestUser, audit: any, scheduledDate: Date) {
    const template = await this.prisma.auditTemplate.findFirst({ where: { id: audit.templateId } });
    if (template?.status === 'ARCHIVED') return;
    const dueDate = new Date(scheduledDate.getTime() + (audit.dueDate.getTime() - audit.scheduledDate.getTime()));
    await this.createAudit(user, {
      templateId: audit.templateId, templateName: template.name, title: audit.title, careHomeIds: [audit.careHomeId], careHomeId: audit.careHomeId,
      auditorId: audit.auditorId, leadId: audit.leadId ?? undefined, scheduledDate, dueDate, auditType: audit.auditType, externalBody: audit.externalBody ?? undefined, externalContact: audit.externalContact ?? undefined, frequency: audit.frequency, priority: audit.priority, scope: audit.scope ?? undefined, instructions: audit.instructions ?? undefined,
    } as never);
  }

  /** Auditors see their own audits; everyone else sees the homes they hold audit:view in. */
  private visibleTo(user: RequestUser) {
    const scope = this.access.scope(user, 'audit:view');
    return {
      ...scopeToOrganisation(user.organisationId),
      ...(scope.all ? {} : { OR: [{ careHomeId: { in: scope.homeIds } }, { auditorId: user.id }, { leadId: user.id }] }),
    };
  }

  private canConduct(user: RequestUser, audit: { auditorId: string; careHomeId: string }): boolean {
    if (!hasPermission(user.access, 'audit:submit', audit.careHomeId)) return false;
    return audit.auditorId === user.id || hasPermission(user.access, 'audit:edit', audit.careHomeId);
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.audit.findFirst({ where: { ...this.visibleTo(user), id } });
    if (!row) throw new NotFoundException('Audit not found.');
    return row;
  }

  private async requireConductable(user: RequestUser, id: string) {
    const row = await this.requireRow(user, id);
    if (!(CONDUCTABLE_STATUSES as readonly string[]).includes(row.status)) throw new ConflictException('This audit can no longer be edited.');
    if (!this.canConduct(user, row)) throw new ForbiddenException('Only the assigned auditor can complete this audit.');
    return row;
  }

  private async requireDecidable(user: RequestUser, id: string) {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'audit:approve', row.careHomeId);
    if (row.status !== 'SUBMITTED') throw new ConflictException('This audit is not waiting for review.');
    if (row.auditorId === user.id) throw new ForbiddenException('An audit must be reviewed by someone other than the auditor.');
    return row;
  }

  private async questionsOf(templateId: string) {
    const rows = await this.prisma.auditQuestion.findMany({ where: { templateId } });
    return new Map(rows.map((row) => [row.id, { ...row, options: row.options as never }]));
  }

  /** One auditor per home: the person chosen, or the most local holder of the chosen role in each home. */
  private async auditorsFor(user: RequestUser, dto: ScheduleAuditDto, careHomeIds: string[]): Promise<Map<string, string>> {
    if (!dto.auditorRoleId) return new Map(careHomeIds.map((id) => [id, dto.auditorId as string]));
    const holders = await this.roleHolders.holders(user, dto.auditorRoleId, careHomeIds);
    const missing = holders.find((entry) => !entry.people.length);
    if (missing) throw new BadRequestException(`No one with that role can carry out audits at ${missing.careHomeName}.`);
    return new Map(holders.map((entry) => [entry.careHomeId, entry.people[0].id]));
  }

  private async assertAuditorCan(organisationId: string, auditorId: string, careHomeId: string) {
    await this.assertPerson(organisationId, auditorId);
    const eligible = await this.access.usersWithPermission(organisationId, 'audit:submit', careHomeId);
    if (!eligible.includes(auditorId)) throw new BadRequestException('That person is not able to carry out audits in this care home.');
  }

  private async assertPerson(organisationId: string, userId: string) {
    if (!(await this.prisma.user.count({ where: { id: userId, organisationId, accountStatus: { not: 'DEACTIVATED' } } }))) throw new BadRequestException('That person does not belong to this organisation.');
  }

  /**
   * Evidence on an answer is a file uploaded to this audit, or a file already in Evidence Management. The second kind
   * is connected to the audit as it is used, so it shows with the audit's own files and in its report.
   */
  private async assertEvidenceUsable(user: RequestUser, auditId: string, careHomeId: string, evidenceIds?: string[]) {
    if (!evidenceIds?.length) return;
    const unique = [...new Set(evidenceIds)];
    const rows = await this.prisma.evidence.findMany({ where: { id: { in: unique }, organisationId: user.organisationId }, select: { id: true, careHomeId: true, linkedEntityType: true, linkedEntityId: true } });
    if (rows.length !== unique.length) throw new BadRequestException('One of the attached files was not found.');
    const borrowed = rows.filter((row) => !(row.linkedEntityType === AUDIT_ENTITY && row.linkedEntityId === auditId));
    for (const row of borrowed) {
      // A file from another home's register cannot be pulled into this audit.
      if (row.careHomeId && row.careHomeId !== careHomeId) throw new BadRequestException('One of the attached files belongs to a different care home.');
      this.access.assertHome(user, 'evidence:view', row.careHomeId ?? careHomeId);
    }
    if (borrowed.length) await this.prisma.evidenceLink.createMany({ data: borrowed.map((row) => ({ organisationId: user.organisationId, evidenceId: row.id, entityType: AUDIT_ENTITY, entityId: auditId, createdBy: CreatorHelper.resolve(user) })), skipDuplicates: true });
  }

  // ── follow-ups ────────────────────────────────────────────────────────────
  /** A failed audit can be taken again once its result is in, so the corrective work can be shown to have worked. */
  async retake(user: RequestUser, id: string, dto: FollowUpAuditDto): Promise<AuditDetail> {
    const audit = await this.requireRow(user, id);
    if (!['SUBMITTED', 'APPROVED'].includes(audit.status) || audit.result !== 'FAIL') throw new ConflictException('Only an audit that has been completed and failed can be retaken.');
    return this.followUp(user, audit, dto, 'retaken', dto.frequency ?? 'AD_HOC');
  }

  /** After a pass, the next round is scheduled from the report: once, or on a repeat. */
  async scheduleNextRound(user: RequestUser, id: string, dto: FollowUpAuditDto): Promise<AuditDetail> {
    const audit = await this.requireRow(user, id);
    if (audit.status !== 'APPROVED' || audit.result !== 'PASS') throw new ConflictException('The next round can be scheduled once the audit has passed and been approved.');
    return this.followUp(user, audit, dto, 'next round scheduled', dto.frequency ?? 'AD_HOC');
  }

  private async followUp(user: RequestUser, audit: any, dto: FollowUpAuditDto, verb: string, frequency: string): Promise<AuditDetail> {
    this.access.assertHome(user, 'audit:create', audit.careHomeId);
    const scheduledDate = new Date(dto.scheduledDate);
    const dueDate = new Date(dto.dueDate);
    if (dueDate < scheduledDate) throw new BadRequestException('The due date cannot be before the start date.');
    const template = await this.prisma.auditTemplate.findFirst({ where: { id: audit.templateId } });
    if (!template || template.status === 'ARCHIVED') throw new ConflictException('The template for this audit has been archived, so it cannot be scheduled again.');
    await this.assertAuditorCan(user.organisationId, audit.auditorId, audit.careHomeId);
    const created = await this.createAudit(user, {
      templateId: audit.templateId, templateName: template.name, title: audit.title, careHomeIds: [audit.careHomeId], careHomeId: audit.careHomeId, auditorId: audit.auditorId, leadId: audit.leadId ?? undefined,
      scheduledDate, dueDate, auditType: audit.auditType, externalBody: audit.externalBody ?? undefined, externalContact: audit.externalContact ?? undefined, frequency, priority: audit.priority, scope: audit.scope ?? undefined, instructions: audit.instructions ?? undefined,
    } as never);
    await this.prisma.audit.update({ where: { id: created.id }, data: { retakeOfId: audit.id } });
    await this.activity.add(user, user.organisationId, AUDIT_ENTITY, audit.id, `Audit ${verb}: ${created.reference}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'audit.follow-up.scheduled', entityType: 'Audit', entityId: audit.id, careHomeId: audit.careHomeId, metadata: { note: `Audit ${verb}: ${created.reference}`, followUpId: created.id } });
    return this.get(user, created.id);
  }

  private findingView(finding: any, actions: LinkedActionView[]): AuditFindingView {
    return { id: finding.id, reference: finding.reference, questionId: finding.questionId, title: finding.title, description: finding.description, severity: finding.severity, careHomeId: finding.careHomeId, auditId: finding.auditId, createdAt: finding.createdAt.toISOString(), actions };
  }
}

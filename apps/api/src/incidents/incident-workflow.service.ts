import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { IncidentDetail, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionsService } from '../actions/actions.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { INCIDENT_ENTITY, INVESTIGATION_DUE_DAYS, SETTLED_ACTION_STATUSES } from './constants/incident.constants';
import { CloseIncidentDto, CompleteTriageDto, ReviewIncidentDto, SubmitInvestigationDto } from './dto/incident.dto';
import { IncidentEscalationService } from './incident-escalation.service';
import { IncidentsService } from './incidents.service';
import { INCIDENT_TRANSITIONS, nextIncidentStatus, transitionProblems, type IncidentTransition, type TransitionContext } from './helpers/incident-workflow.helper';

/** Each step of Reported → Triage → Investigation → Review → Action Management → Closure. */
@Injectable()
export class IncidentWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly incidents: IncidentsService,
    private readonly escalation: IncidentEscalationService,
    private readonly actions: ActionsService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly auditLog: AuditService,
  ) {}

  async startTriage(user: RequestUser, id: string): Promise<IncidentDetail> {
    const row = await this.incidents.requireRow(user, id);
    this.access.assertHome(user, 'incident:assign', row.careHomeId);
    this.step('START_TRIAGE', row.status);
    await this.prisma.incident.update({ where: { id }, data: { status: 'TRIAGE', updatedBy: CreatorHelper.resolve(user) } });
    await this.record(user, row, 'start-triage', 'Triage started');
    return this.incidents.get(user, id);
  }

  async completeTriage(user: RequestUser, id: string, dto: CompleteTriageDto): Promise<IncidentDetail> {
    const row = await this.incidents.requireRow(user, id);
    this.access.assertHome(user, 'incident:assign', row.careHomeId);
    this.step('COMPLETE_TRIAGE', row.status);
    const eligible = await this.access.usersWithPermission(user.organisationId, 'incident:edit', row.careHomeId);
    this.assertAllowed('COMPLETE_TRIAGE', { actorId: user.id, investigatorId: dto.investigatorId, investigatorCanEdit: eligible.includes(dto.investigatorId), severityConfirmed: dto.severityConfirmed !== false });

    const updated = await this.prisma.incident.update({ where: { id }, data: { status: 'INVESTIGATION', severity: dto.severity as never, investigatorId: dto.investigatorId, updatedBy: CreatorHelper.resolve(user) } });
    await this.tasks.completeForSource(INCIDENT_ENTITY, id, 'INCIDENT');
    await this.giveInvestigation(user, row, dto.investigatorId, 'Investigate incident');
    const note = dto.notes?.trim() ? `: ${dto.notes.trim()}` : '';
    await this.record(user, row, 'triaged', `Triage complete, severity ${dto.severity.toLowerCase()}${note}`);
    if (dto.severity !== row.severity) await this.escalation.apply(user, updated);
    return this.incidents.get(user, id);
  }

  async submitInvestigation(user: RequestUser, id: string, dto: SubmitInvestigationDto): Promise<IncidentDetail> {
    const row = await this.incidents.requireRow(user, id);
    this.step('SUBMIT_INVESTIGATION', row.status);
    if (row.investigatorId !== user.id) this.access.assertHome(user, 'incident:edit', row.careHomeId);
    this.assertAllowed('SUBMIT_INVESTIGATION', { actorId: user.id, investigatorId: row.investigatorId, findings: dto.findings, rootCause: dto.rootCause });

    await this.prisma.incident.update({
      where: { id },
      data: { status: 'REVIEW', investigationFindings: dto.findings.trim(), rootCause: dto.rootCause.trim(), lessonsLearned: dto.lessonsLearned?.trim() || null, updatedBy: CreatorHelper.resolve(user) },
    });
    await this.tasks.completeForSource(INCIDENT_ENTITY, id, 'INCIDENT');
    const reviewers = (await this.access.usersWithPermission(user.organisationId, 'incident:close', row.careHomeId)).filter((reviewer) => reviewer !== row.investigatorId && reviewer !== user.id);
    await this.notifications.notify(user.organisationId, reviewers, { type: 'incident.review', title: 'An incident investigation needs your review', link: this.link(id) });
    await this.record(user, row, 'investigation-submitted', 'Investigation submitted for review');
    return this.incidents.get(user, id);
  }

  async review(user: RequestUser, id: string, dto: ReviewIncidentDto): Promise<IncidentDetail> {
    const row = await this.incidents.requireRow(user, id);
    this.access.assertHome(user, 'incident:close', row.careHomeId);
    const transition: IncidentTransition = dto.decision === 'APPROVE' ? 'APPROVE_REVIEW' : 'RETURN_REVIEW';
    this.step(transition, row.status);
    this.assertAllowed(transition, { actorId: user.id, investigatorId: row.investigatorId, comments: dto.comments });
    if (dto.decision === 'APPROVE' && dto.raiseAction) this.access.assertHome(user, 'correctiveAction:create', row.careHomeId);

    await this.prisma.incident.update({ where: { id }, data: { status: INCIDENT_TRANSITIONS[transition].to, updatedBy: CreatorHelper.resolve(user) } });
    if (dto.decision === 'RETURN') {
      if (row.investigatorId) await this.giveInvestigation(user, row, row.investigatorId, `Investigation sent back: ${row.title}`);
      await this.record(user, row, 'review-returned', `Investigation sent back: ${dto.comments?.trim()}`);
    } else {
      // The reviewer decides whether an action is raised now; nothing is created silently.
      if (dto.raiseAction) await this.actions.create(user, { title: dto.raiseAction.title, sourceType: 'INCIDENT', sourceId: id, ownerId: dto.raiseAction.ownerId, dueDate: dto.raiseAction.dueDate });
      await this.record(user, row, 'review-approved', `Investigation approved${dto.comments?.trim() ? `: ${dto.comments.trim()}` : ''}`);
    }
    return this.incidents.get(user, id);
  }

  async close(user: RequestUser, id: string, dto: CloseIncidentDto): Promise<IncidentDetail> {
    const row = await this.incidents.requireRow(user, id);
    this.access.assertHome(user, 'incident:close', row.careHomeId);
    this.step('CLOSE', row.status);
    const unsettledActionCount = await this.prisma.correctiveAction.count({ where: { organisationId: user.organisationId, sourceType: 'INCIDENT', sourceId: id, status: { notIn: SETTLED_ACTION_STATUSES as unknown as never[] } } });
    this.assertAllowed('CLOSE', { actorId: user.id, investigatorId: row.investigatorId, comments: dto.comments, unsettledActionCount });

    await this.prisma.incident.update({ where: { id }, data: { status: 'CLOSED', closedAt: new Date(), closedById: user.id, closureComments: dto.comments.trim(), updatedBy: CreatorHelper.resolve(user) } });
    await this.tasks.completeForSource(INCIDENT_ENTITY, id, 'INCIDENT');
    await this.notifications.notify(user.organisationId, [row.reporterId, row.investigatorId ?? ''].filter((person) => person && person !== user.id), { type: 'incident.closed', title: 'An incident you were involved in was closed', link: this.link(id) });
    await this.record(user, row, 'closed', `Closed: ${dto.comments.trim()}`);
    return this.incidents.get(user, id);
  }

  // ── internals ─────────────────────────────────────────────────────────────
  private step(transition: IncidentTransition, status: string): void {
    if (!nextIncidentStatus(transition, status as never)) throw new ConflictException('This step is not available at the incident\'s current stage.');
  }

  private assertAllowed(transition: IncidentTransition, context: TransitionContext): void {
    const problems = transitionProblems(transition, context);
    if (!problems.length) return;
    // A rule about who decides is a permission matter; the rest is something the person can fix.
    if (problems.some((problem) => problem.includes('someone other than the investigator'))) throw new ForbiddenException(problems[0]);
    throw new BadRequestException({ message: problems.join(' '), problems });
  }

  private async giveInvestigation(user: RequestUser, row: { id: string; organisationId: string; careHomeId: string; title: string }, investigatorId: string, title: string) {
    const due = startOfUtcDay();
    due.setUTCDate(due.getUTCDate() + INVESTIGATION_DUE_DAYS);
    await this.tasks.createRecord(row.organisationId, { type: 'INCIDENT', title: `${title}: ${row.title}`.slice(0, 200), careHomeId: row.careHomeId, assigneeId: investigatorId, dueDate: due, sourceType: INCIDENT_ENTITY, sourceId: row.id }, user);
    await this.notifications.notify(row.organisationId, [investigatorId].filter((person) => person !== user.id), { type: 'incident.assigned', title: 'An incident was assigned to you to investigate', link: this.link(row.id) });
  }

  private async record(user: RequestUser, row: { id: string; careHomeId: string }, action: string, message: string) {
    await this.activity.add(user, user.organisationId, INCIDENT_ENTITY, row.id, message, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: `incident.${action}`, entityType: INCIDENT_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
  }

  private link(id: string) {
    return `/incidents/detail/?id=${id}`;
  }
}

import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  normaliseQuestions,
  normaliseResponses,
  scoreItem,
  type CqcAssessmentDetail,
  type CqcAssessmentItemView,
  type CqcAssessmentResult,
  type CqcRating,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionRaisingService } from '../actions/action-raising.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import type { UploadedFileInput } from '../evidence/evidence.service';
import { EvidenceService } from '../evidence/evidence.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CqcAssessmentViewsService } from './cqc-assessment-views.service';
import { CqcAssessmentsService } from './cqc-assessments.service';
import { CqcMethodologyService } from './cqc-methodology.service';
import { DecideAssessmentDto, RaiseItemActionDto, RespondDto } from './dto/cqc-assessment.dto';
import { canDecide, canRespond, canReturn, canReview, canSubmit } from './helpers/inspection-rules.helper';
import type { CqcAssessmentRow } from './interfaces/cqc-assessment-row.interface';

const DETAIL_LINK = (id: string) => `/compliance/cqc/assessments/detail/?id=${id}`;
const APPROVALS_LINK = '/compliance/approvals/';
/** Ratings that raise an improvement action on their own when the inspection is approved. */
const AUTO_ACTION_RATINGS: readonly string[] = ['REQUIRES_IMPROVEMENT', 'INADEQUATE'];

/**
 * Doing an inspection: answering each question (Yes, No or Not applicable) with comments and evidence, a person's own
 * rating where they disagree with the points, then submit, review and approval. Approval raises an improvement action
 * for every item at Requires improvement or Inadequate.
 */
@Injectable()
export class CqcInspectionWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly methodology: CqcMethodologyService,
    private readonly views: CqcAssessmentViewsService,
    private readonly inspections: CqcAssessmentsService,
    private readonly evidence: EvidenceService,
    private readonly actionRaising: ActionRaisingService,
  ) {}

  /** Saves one change to an item and returns just that item, so answering stays quick. */
  async respond(user: RequestUser, id: string, itemId: string, dto: RespondDto): Promise<CqcAssessmentItemView> {
    const row = await this.requireAnswerable(user, id);
    const item = await this.requireItem(id, itemId);
    const questions = normaliseQuestions(item.questions);
    const responses = normaliseResponses(item.answers, questions.length);
    if (dto.question) {
      if (dto.question.questionIndex >= questions.length) throw new BadRequestException('That question is not part of this item.');
      const current = responses[dto.question.questionIndex];
      responses[dto.question.questionIndex] = {
        ...current,
        answer: dto.question.answer === undefined ? current.answer : (dto.question.answer as typeof current.answer),
        comment: dto.question.comment === undefined ? current.comment : dto.question.comment.trim() || null,
      };
    }
    const rules = (await this.methodology.active(row.organisationId)).rules;
    let ratingOverridden = item.ratingOverridden;
    let overrideRating = ratingOverridden ? (item.rating as CqcRating | null) : null;
    let overrideReason = item.overrideReason;
    if (dto.clearOverride) { ratingOverridden = false; overrideRating = null; overrideReason = null; }
    if (dto.overrideRating) {
      if (!rules.scoring.allowOverride) throw new ForbiddenException('Your rating rules do not allow a calculated rating to be replaced.');
      if ((dto.overrideReason?.trim().length ?? 0) < 3) throw new BadRequestException('Say why you are choosing a different rating from the one the points give.');
      ratingOverridden = true; overrideRating = dto.overrideRating as CqcRating; overrideReason = dto.overrideReason?.trim() ?? null;
    }
    const calculated = scoreItem(questions, responses, rules.scoring);
    await this.prisma.cqcAssessmentItem.update({
      where: { id: itemId },
      data: {
        answers: responses as never, score: calculated.score, calculatedRating: calculated.rating as never, ratingOverridden, overrideReason,
        rating: (ratingOverridden ? overrideRating : calculated.rating) as never, comments: dto.comments === undefined ? undefined : dto.comments.trim() || null,
        respondedById: user.id, respondedAt: new Date(),
      },
    });
    if (dto.overrideRating || dto.clearOverride) await this.audit.record(user, { action: dto.clearOverride ? 'cqc.assessment.overrideCleared' : 'cqc.assessment.ratingOverridden', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId, metadata: { item: item.reference, rating: overrideRating, reason: overrideReason } });
    return (await this.views.items(row, rules, itemId))[0];
  }

  /** Uploads a file as the evidence for one answer. It is filed in Evidence Management under the inspection and the framework item. */
  async uploadAnswerEvidence(user: RequestUser, id: string, itemId: string, questionIndex: number, file: UploadedFileInput | undefined, title?: string): Promise<CqcAssessmentItemView> {
    const row = await this.requireAnswerable(user, id);
    const item = await this.requireItem(id, itemId);
    const question = normaliseQuestions(item.questions)[questionIndex];
    if (!question) throw new BadRequestException('That question is not part of this item.');
    const uploaded = await this.evidence.upload(user, file, {
      title: (title?.trim() || question.evidenceRequirement || `${item.reference} ${item.title}`).slice(0, 160), category: 'Inspection evidence', description: question.text.slice(0, 500),
      careHomeId: row.careHomeId, linkedEntityType: 'CqcAssessment', linkedEntityId: id, source: 'Inspections', domains: item.domains.join(','),
    });
    await this.linkToFrameworkItem(user, uploaded.id, item.itemKind, item.sourceId, id);
    return this.addEvidenceToAnswer(user, row, item, questionIndex, uploaded.id);
  }

  /** Attaches evidence already in Evidence Management to one answer. */
  async linkAnswerEvidence(user: RequestUser, id: string, itemId: string, questionIndex: number, evidenceId: string): Promise<CqcAssessmentItemView> {
    const row = await this.requireAnswerable(user, id);
    const item = await this.requireItem(id, itemId);
    const found = await this.prisma.evidence.findFirst({ where: { id: evidenceId, organisationId: row.organisationId, deletedAt: null, OR: [{ careHomeId: row.careHomeId }, { careHomeId: null }] } });
    if (!found) throw new NotFoundException('That evidence was not found for this home.');
    await this.linkToFrameworkItem(user, evidenceId, item.itemKind, item.sourceId, id);
    return this.addEvidenceToAnswer(user, row, item, questionIndex, evidenceId);
  }

  /** Gives a web page as the evidence for one answer. */
  async addAnswerLink(user: RequestUser, id: string, itemId: string, questionIndex: number, link: { title: string; url: string }): Promise<CqcAssessmentItemView> {
    const row = await this.requireAnswerable(user, id);
    const item = await this.requireItem(id, itemId);
    const questions = normaliseQuestions(item.questions);
    const responses = normaliseResponses(item.answers, questions.length);
    if (!responses[questionIndex]) throw new BadRequestException('That question is not part of this item.');
    const links = responses[questionIndex].links ?? [];
    if (links.length >= 10) throw new BadRequestException('An answer can have up to 10 links.');
    responses[questionIndex] = { ...responses[questionIndex], links: [...links, { title: link.title.trim(), url: link.url.trim() }] };
    return this.saveResponses(user, row, item, responses);
  }

  async removeAnswerLink(user: RequestUser, id: string, itemId: string, questionIndex: number, linkIndex: number): Promise<CqcAssessmentItemView> {
    const row = await this.requireAnswerable(user, id);
    const item = await this.requireItem(id, itemId);
    const questions = normaliseQuestions(item.questions);
    const responses = normaliseResponses(item.answers, questions.length);
    if (!responses[questionIndex]) throw new BadRequestException('That question is not part of this item.');
    responses[questionIndex] = { ...responses[questionIndex], links: (responses[questionIndex].links ?? []).filter((_, position) => position !== linkIndex) };
    return this.saveResponses(user, row, item, responses);
  }

  /** Takes evidence off an answer. The evidence itself stays in Evidence Management. */
  async removeAnswerEvidence(user: RequestUser, id: string, itemId: string, questionIndex: number, evidenceId: string): Promise<CqcAssessmentItemView> {
    const row = await this.requireAnswerable(user, id);
    const item = await this.requireItem(id, itemId);
    const questions = normaliseQuestions(item.questions);
    const responses = normaliseResponses(item.answers, questions.length);
    if (!responses[questionIndex]) throw new BadRequestException('That question is not part of this item.');
    responses[questionIndex] = { ...responses[questionIndex], evidenceIds: responses[questionIndex].evidenceIds.filter((entry) => entry !== evidenceId) };
    return this.saveResponses(user, row, item, responses);
  }

  /** Sends the inspection on. A one-off trial is finished there and then; anything else goes to its reviewer. */
  async submit(user: RequestUser, id: string): Promise<CqcAssessmentDetail> {
    const row = await this.inspections.requireVisible(user, id);
    if (!canSubmit(user, row)) throw new ForbiddenException('Only the lead, or someone who can edit compliance, can submit it.');
    const active = await this.methodology.active(row.organisationId);
    const items = await this.views.items(row, active.rules);
    const unanswered = items.filter((item) => (item.questions.length ? item.calculated.questionsAnswered < item.questions.length && !item.ratingOverridden : !item.rating && !item.insufficientEvidence));
    if (unanswered.length) throw new BadRequestException(`${unanswered.length} item${unanswered.length === 1 ? ' is' : 's are'} not finished: ${this.references(unanswered)}. Answer every question, or give items without questions a rating.`);
    if (active.rules.scoring.requireEvidenceForYes) {
      const missing = items.filter((item) => item.calculated.yesWithoutEvidence > 0 && !item.ratingOverridden);
      if (missing.length) throw new BadRequestException(`Every Yes needs evidence attached. Add it in ${this.references(missing)}.`);
    }
    const result = await this.views.compute(row, items, active.rules, active);
    const now = new Date();
    if (row.type === 'ONE_OFF_TRIAL') {
      await this.prisma.cqcAssessment.update({ where: { id }, data: { status: 'APPROVED', result: result as never, approvedResult: result as never, overallRating: (result.overall.rating ?? null) as never, submittedById: user.id, submittedAt: now, decidedById: user.id, decidedAt: now, updatedBy: CreatorHelper.resolve(user) } });
      await this.audit.record(user, { action: 'cqc.assessment.trialCompleted', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId });
      return this.inspections.get(user, id);
    }
    await this.prisma.cqcAssessment.update({ where: { id }, data: { status: 'PENDING_REVIEW', result: result as never, submittedById: user.id, submittedAt: now, decisionComments: null, reviewComments: null, reviewedById: null, reviewedAt: null, updatedBy: CreatorHelper.resolve(user) } });
    const recipients = row.reviewerId ? [row.reviewerId] : (await this.access.usersWithPermission(user.organisationId, 'compliance:approve', row.careHomeId)).filter((person) => person !== user.id && person !== row.leadId);
    await this.notifications.notify(user.organisationId, recipients, { type: 'compliance.approval.requested', title: 'An inspection needs your review', body: row.name, link: APPROVALS_LINK, careHomeId: row.careHomeId });
    await this.audit.record(user, { action: 'cqc.assessment.submitted', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId });
    return this.inspections.get(user, id);
  }

  /** The reviewer has checked it; it goes to the approver. */
  async review(user: RequestUser, id: string, dto: DecideAssessmentDto): Promise<CqcAssessmentDetail> {
    const row = await this.inspections.requireVisible(user, id);
    if (!canReview(user, row)) throw new ForbiddenException('Only the named reviewer can review this inspection now.');
    await this.prisma.cqcAssessment.update({ where: { id }, data: { status: 'PENDING_APPROVAL', reviewedById: user.id, reviewedAt: new Date(), reviewComments: dto.comments?.trim() || null } });
    if (row.approverId) await this.notifications.notify(user.organisationId, [row.approverId], { type: 'compliance.approval.requested', title: 'An inspection needs your approval', body: row.name, link: APPROVALS_LINK, careHomeId: row.careHomeId });
    await this.audit.record(user, { action: 'cqc.assessment.reviewed', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId });
    return this.inspections.get(user, id);
  }

  /** Final approval. Only an approved result is used elsewhere, and it raises actions for the weak items. */
  async approve(user: RequestUser, id: string, dto: DecideAssessmentDto): Promise<CqcAssessmentDetail> {
    const row = await this.inspections.requireVisible(user, id);
    if (!canDecide(user, row)) throw new ForbiddenException('Only the named approver can approve this inspection now.');
    const result = row.result as unknown as CqcAssessmentResult;
    // When the engine says a person must look closely, the approver has to say they did.
    if (result?.requiresManualReview && !dto.comments?.trim()) throw new BadRequestException(`Add a comment before approving. A closer look is needed: ${result.reviewReasons.join(' ')}`);
    await this.prisma.cqcAssessment.update({
      where: { id },
      data: { status: 'APPROVED', approvedResult: row.result as never, overallRating: (result?.overall.rating ?? null) as never, decidedById: user.id, decidedAt: new Date(), decisionComments: dto.comments?.trim() || null },
    });
    const raised = await this.raiseAutomaticActions(user, row);
    await this.notifications.notify(user.organisationId, [row.leadId, row.submittedById ?? ''].filter(Boolean), { type: 'cqc.assessment.approved', title: 'Your inspection was approved', body: raised ? `${row.name}. ${raised} improvement action${raised === 1 ? ' was' : 's were'} raised.` : row.name, link: DETAIL_LINK(id), careHomeId: row.careHomeId });
    await this.audit.record(user, { action: 'cqc.assessment.approved', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId, metadata: { actionsRaised: raised } });
    return this.inspections.get(user, id);
  }

  async returnAssessment(user: RequestUser, id: string, dto: DecideAssessmentDto): Promise<CqcAssessmentDetail> {
    if (!dto.comments?.trim()) throw new BadRequestException('Explain what needs to change.');
    const row = await this.inspections.requireVisible(user, id);
    if (!canReturn(user, row)) throw new ForbiddenException('Only the reviewer or approver whose turn it is can send it back.');
    await this.prisma.cqcAssessment.update({ where: { id }, data: { status: 'RETURNED', decidedById: user.id, decidedAt: new Date(), decisionComments: dto.comments.trim() } });
    await this.notifications.notify(user.organisationId, [row.leadId, row.submittedById ?? ''].filter(Boolean), { type: 'cqc.assessment.returned', title: 'Your inspection was sent back', body: dto.comments.trim(), link: DETAIL_LINK(id), careHomeId: row.careHomeId });
    await this.audit.record(user, { action: 'cqc.assessment.returned', entityType: 'CqcAssessment', entityId: id, careHomeId: row.careHomeId });
    return this.inspections.get(user, id);
  }

  /** Raises an action for one item of an approved inspection, for example to move a Good item to Outstanding. */
  async raiseItemAction(user: RequestUser, id: string, itemId: string, dto: RaiseItemActionDto): Promise<CqcAssessmentDetail> {
    const row = await this.inspections.requireVisible(user, id);
    if (row.status !== 'APPROVED' || row.type === 'ONE_OFF_TRIAL') throw new ConflictException('Actions are raised from approved inspections only, and not from one-off trials.');
    this.access.assertHome(user, 'correctiveAction:create', row.careHomeId);
    const item = await this.requireItem(id, itemId);
    if (item.actionId) throw new ConflictException('This item already has an improvement action.');
    if (!item.rating) throw new BadRequestException('This item has no rating to act on.');
    const action = await this.actionRaising.raiseForInspectionItem(user, { itemId, careHomeId: row.careHomeId, inspectionReference: row.reference, inspectionName: row.name, itemReference: item.reference, itemTitle: item.title, rating: item.rating, score: item.score, title: dto.title });
    if (action) await this.prisma.cqcAssessmentItem.update({ where: { id: itemId }, data: { actionId: action.id } });
    return this.inspections.get(user, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async raiseAutomaticActions(user: RequestUser, row: CqcAssessmentRow): Promise<number> {
    if (row.type === 'ONE_OFF_TRIAL') return 0;
    const items = await this.prisma.cqcAssessmentItem.findMany({ where: { assessmentId: row.id, actionId: null, rating: { in: AUTO_ACTION_RATINGS as never[] } } });
    let raised = 0;
    for (const item of items) {
      const action = await this.actionRaising.raiseForInspectionItem(user, { itemId: item.id, careHomeId: row.careHomeId, inspectionReference: row.reference, inspectionName: row.name, itemReference: item.reference, itemTitle: item.title, rating: item.rating as string, score: item.score });
      if (!action) continue;
      await this.prisma.cqcAssessmentItem.update({ where: { id: item.id }, data: { actionId: action.id } });
      raised++;
    }
    return raised;
  }

  private async addEvidenceToAnswer(user: RequestUser, row: CqcAssessmentRow, item: Awaited<ReturnType<CqcInspectionWorkflowService['requireItem']>>, questionIndex: number, evidenceId: string) {
    const questions = normaliseQuestions(item.questions);
    const responses = normaliseResponses(item.answers, questions.length);
    if (!responses[questionIndex]) throw new BadRequestException('That question is not part of this item.');
    if (!responses[questionIndex].evidenceIds.includes(evidenceId)) responses[questionIndex] = { ...responses[questionIndex], evidenceIds: [...responses[questionIndex].evidenceIds, evidenceId] };
    return this.saveResponses(user, row, item, responses);
  }

  private async saveResponses(user: RequestUser, row: CqcAssessmentRow, item: Awaited<ReturnType<CqcInspectionWorkflowService['requireItem']>>, responses: ReturnType<typeof normaliseResponses>) {
    const rules = (await this.methodology.active(row.organisationId)).rules;
    const calculated = scoreItem(normaliseQuestions(item.questions), responses, rules.scoring);
    await this.prisma.cqcAssessmentItem.update({
      where: { id: item.id },
      data: { answers: responses as never, score: calculated.score, calculatedRating: calculated.rating as never, rating: (item.ratingOverridden ? item.rating : calculated.rating) as never, respondedById: user.id, respondedAt: new Date() },
    });
    return (await this.views.items(row, rules, item.id))[0];
  }

  /** Files evidence under the framework item and the inspection, so Evidence Management shows what it supports. */
  private async linkToFrameworkItem(user: RequestUser, evidenceId: string, itemKind: string, sourceId: string, inspectionId: string) {
    await this.prisma.evidenceLink.createMany({
      data: [
        { organisationId: user.organisationId, evidenceId, entityType: itemKind === 'KLOE' ? 'Kloe' : 'QualityStatement', entityId: sourceId, createdBy: CreatorHelper.resolve(user) },
        { organisationId: user.organisationId, evidenceId, entityType: 'CqcAssessment', entityId: inspectionId, createdBy: CreatorHelper.resolve(user) },
      ],
      skipDuplicates: true,
    });
  }

  private async requireAnswerable(user: RequestUser, id: string) {
    const row = await this.inspections.requireVisible(user, id);
    if (!canRespond(user, row)) throw new ForbiddenException(['IN_PROGRESS', 'RETURNED'].includes(row.status) ? 'Only the inspection team, or someone who can edit compliance, can answer.' : 'This inspection is not open for answers.');
    return row;
  }

  private async requireItem(assessmentId: string, itemId: string) {
    const item = await this.prisma.cqcAssessmentItem.findFirst({ where: { id: itemId, assessmentId } });
    if (!item) throw new NotFoundException('That item is not part of this inspection.');
    return item;
  }

  private references(items: Array<{ reference: string }>) {
    const shown = items.slice(0, 5).map((item) => item.reference).join(', ');
    return items.length > 5 ? `${shown} and ${items.length - 5} more` : shown;
  }
}


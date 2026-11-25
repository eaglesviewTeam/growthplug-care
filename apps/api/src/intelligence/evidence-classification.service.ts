import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '@growthplug-care/db';
import { EVIDENCE_CATEGORIES, CLASSIFICATION_STATUSES, type EvidenceClassificationView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { IntelligenceAiService } from './ai/intelligence-ai.service';
import { CLASSIFICATION_ENTITY, EVIDENCE_UPLOADED_EVENT, UNCLASSIFIED_EVIDENCE_TYPES } from './constants/intelligence.constants';
import type { AcceptClassificationDto, ListClassificationsDto } from './dto/intelligence.dto';
import { ALLOWED_CLASSIFICATION_CATEGORIES, candidateRequirements, classifyEvidence, validateRefinement, type RequirementCandidate } from './helpers/evidence-classifier.helper';
import { CLASSIFICATION_SYSTEM_PROMPT, classificationUserMessage } from './helpers/prompt.helper';

const MAX_VISIBLE_EVIDENCE = 5000;
const REQUIREMENT_LIMIT = 2000;

export interface EvidenceUploadedEvent {
  evidenceId: string;
  organisationId: string;
}

/**
 * Suggests a category, title and matching requirement for uploaded evidence. Only the file name, title,
 * description and category are ever read, and nothing is applied until a person accepts it.
 */
@Injectable()
export class EvidenceClassificationService {
  private readonly logger = new Logger(EvidenceClassificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly ai: IntelligenceAiService,
  ) {}

  /** Runs after an upload, outside the request. A failure here is logged and never reaches the uploader. */
  @OnEvent(EVIDENCE_UPLOADED_EVENT, { async: true })
  async onEvidenceUploaded(event: EvidenceUploadedEvent): Promise<void> {
    try {
      await this.classify(event.organisationId, event.evidenceId);
    } catch (error) {
      this.logger.warn(`Evidence classification failed: ${error instanceof Error ? error.constructor.name : 'unknown error'}`);
    }
  }

  /** Creates the suggestion, or returns the one that exists. Restricted record types are skipped entirely. */
  async classify(organisationId: string, evidenceId: string, force = false): Promise<{ id: string } | null> {
    const evidence = await this.prisma.evidence.findFirst({ where: { id: evidenceId, organisationId } });
    if (!evidence || (evidence.linkedEntityType && (UNCLASSIFIED_EVIDENCE_TYPES as readonly string[]).includes(evidence.linkedEntityType))) return null;
    const existing = await this.prisma.evidenceClassification.findFirst({ where: { evidenceId, organisationId } });
    if (existing && (!force || existing.status !== 'SUGGESTED')) return { id: existing.id };

    const requirements = await this.requirementCandidates(organisationId);
    const input = { fileName: evidence.fileName, title: evidence.title, description: evidence.description, category: evidence.category };
    let suggestion = classifyEvidence(input, requirements);
    let provider = 'rules';

    if (this.ai.enabled) {
      const candidates = candidateRequirements(input, requirements);
      const refined = await this.ai.completeJson({
        system: CLASSIFICATION_SYSTEM_PROMPT,
        user: classificationUserMessage(input, EVIDENCE_CATEGORIES, candidates.map((candidate) => ({ reference: candidate.reference, title: candidate.title }))),
        validate: (raw) => validateRefinement(raw, ALLOWED_CLASSIFICATION_CATEGORIES, candidates.map((candidate) => candidate.reference)),
        maxTokens: 600,
      });
      if (refined) {
        const matched = candidates.find((candidate) => candidate.reference === refined.value.requirementReference);
        suggestion = {
          suggestedCategory: refined.value.category,
          suggestedTitle: refined.value.title && refined.value.title !== evidence.title ? refined.value.title : suggestion.suggestedTitle,
          suggestedRequirementId: matched?.id ?? null,
          confidence: Math.min(0.95, refined.value.confidence),
        };
        provider = refined.label;
      }
    }

    const data = {
      suggestedCategory: suggestion.suggestedCategory,
      suggestedTitle: suggestion.suggestedTitle,
      suggestedRequirementId: suggestion.suggestedRequirementId,
      confidence: suggestion.confidence,
      status: 'SUGGESTED' as const,
      provider,
    };
    const row = existing
      ? await this.prisma.evidenceClassification.update({ where: { id: existing.id }, data })
      : await this.prisma.evidenceClassification.create({ data: { organisationId, evidenceId, ...data } });
    return { id: row.id };
  }

  /** On request for evidence uploaded before this existed, or to run it again. Needs the right to edit that evidence. */
  async classifyOnRequest(user: RequestUser, evidenceId: string): Promise<EvidenceClassificationView> {
    const evidence = await this.prisma.evidence.findFirst({ where: scopeToOrganisation(user.organisationId, { id: evidenceId }) });
    if (!evidence) throw new NotFoundException('Evidence not found.');
    this.access.assertHome(user, 'evidence:edit', evidence.careHomeId);
    const result = await this.classify(user.organisationId, evidenceId, true);
    if (!result) throw new BadRequestException('Files attached to restricted records are not classified.');
    return (await this.viewsFor(user.organisationId, [result.id]))[0];
  }

  async list(user: RequestUser, query: ListClassificationsDto): Promise<Paginated<EvidenceClassificationView>> {
    const evidenceIds = await this.visibleEvidenceIds(user, query.careHomeId, query.search);
    const where = { organisationId: user.organisationId, evidenceId: { in: evidenceIds }, ...enumFilter(query.status, CLASSIFICATION_STATUSES, 'status') };
    const [rows, total] = await Promise.all([
      this.prisma.evidenceClassification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit, select: { id: true } }),
      this.prisma.evidenceClassification.count({ where }),
    ]);
    const views = await this.viewsFor(user.organisationId, rows.map((row) => row.id));
    return Pagination.of(views, total, query) as unknown as Paginated<EvidenceClassificationView>;
  }

  async accept(user: RequestUser, id: string, dto: AcceptClassificationDto): Promise<EvidenceClassificationView> {
    const { classification, evidence } = await this.requirePending(user, id);
    const category = (dto.category ?? classification.suggestedCategory ?? evidence.category ?? '').trim() || null;
    const title = (dto.title ?? classification.suggestedTitle ?? evidence.title).trim();
    const data: Record<string, unknown> = { category, title, updatedBy: CreatorHelper.resolve(user) };

    if (dto.linkRequirement) {
      if (!classification.suggestedRequirementId) throw new BadRequestException('There is no suggested requirement to link.');
      if (!evidence.careHomeId) throw new BadRequestException('Only evidence for a care home can be linked to a requirement.');
      if (evidence.linkedEntityType && evidence.linkedEntityType !== 'ComplianceAssignment') throw new ConflictException('This evidence is already linked to another record.');
      const assignment = await this.prisma.complianceAssignment.findFirst({ where: { organisationId: user.organisationId, requirementId: classification.suggestedRequirementId, careHomeId: evidence.careHomeId } });
      if (!assignment) throw new BadRequestException('That requirement is not assigned to this care home.');
      data['linkedEntityType'] = 'ComplianceAssignment';
      data['linkedEntityId'] = assignment.id;
    }

    await this.prisma.evidence.update({ where: { id: evidence.id }, data });
    await this.prisma.evidenceClassification.update({ where: { id }, data: { status: 'ACCEPTED', reviewedById: user.id, reviewedAt: new Date() } });
    await this.audit.record(user, { action: 'intelligence.evidence.accepted', entityType: CLASSIFICATION_ENTITY, entityId: id, careHomeId: evidence.careHomeId, metadata: { linkedRequirement: !!dto.linkRequirement } });
    return (await this.viewsFor(user.organisationId, [id]))[0];
  }

  async reject(user: RequestUser, id: string): Promise<EvidenceClassificationView> {
    const { evidence } = await this.requirePending(user, id);
    await this.prisma.evidenceClassification.update({ where: { id }, data: { status: 'REJECTED', reviewedById: user.id, reviewedAt: new Date() } });
    await this.audit.record(user, { action: 'intelligence.evidence.rejected', entityType: CLASSIFICATION_ENTITY, entityId: id, careHomeId: evidence.careHomeId });
    return (await this.viewsFor(user.organisationId, [id]))[0];
  }

  /** Suggestions waiting for review, in the homes the person may edit evidence for. */
  async pendingCount(user: RequestUser): Promise<number> {
    const evidenceIds = await this.visibleEvidenceIds(user);
    if (!evidenceIds.length) return 0;
    return this.prisma.evidenceClassification.count({ where: { organisationId: user.organisationId, status: 'SUGGESTED', evidenceId: { in: evidenceIds } } });
  }

  private async requirePending(user: RequestUser, id: string) {
    const classification = await this.prisma.evidenceClassification.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!classification) throw new NotFoundException('Suggestion not found.');
    const evidence = await this.prisma.evidence.findFirst({ where: scopeToOrganisation(user.organisationId, { id: classification.evidenceId }) });
    if (!evidence) throw new NotFoundException('Suggestion not found.');
    this.access.assertHome(user, 'evidence:edit', evidence.careHomeId);
    if (classification.status !== 'SUGGESTED') throw new ConflictException('This suggestion has already been reviewed.');
    return { classification, evidence };
  }

  /** Evidence the person may edit: their homes, plus organisation-wide evidence when they hold the permission organisation-wide. */
  private async visibleEvidenceIds(user: RequestUser, careHomeId?: string, search?: string): Promise<string[]> {
    const scope = this.access.scope(user, 'evidence:edit');
    const homeClauses: object[] = [{ careHomeId: { in: scope.homeIds } }, ...(user.access.organisation.includes('evidence:edit') ? [{ careHomeId: null }] : [])];
    const rows = await this.prisma.evidence.findMany({
      where: {
        organisationId: user.organisationId,
        OR: homeClauses,
        ...(careHomeId ? { careHomeId } : {}),
        ...(search?.trim() ? { AND: [{ OR: [{ title: { contains: search.trim(), mode: 'insensitive' } }, { fileName: { contains: search.trim(), mode: 'insensitive' } }] }] } : {}),
      },
      select: { id: true },
      take: MAX_VISIBLE_EVIDENCE,
    });
    return rows.map((row) => row.id);
  }

  private async requirementCandidates(organisationId: string): Promise<RequirementCandidate[]> {
    const rows = await this.prisma.complianceRequirement.findMany({
      where: { organisationId, isActive: true },
      select: { id: true, reference: true, title: true, category: { select: { name: true } } },
      take: REQUIREMENT_LIMIT,
    });
    return rows.map((row) => ({ id: row.id, reference: row.reference, title: row.title, categoryName: row.category.name }));
  }

  private async viewsFor(organisationId: string, ids: string[]): Promise<EvidenceClassificationView[]> {
    if (!ids.length) return [];
    const rows = await this.prisma.evidenceClassification.findMany({ where: { organisationId, id: { in: ids } }, orderBy: { createdAt: 'desc' } });
    const [evidence, requirements, reviewers] = await Promise.all([
      this.prisma.evidence.findMany({ where: { organisationId, id: { in: rows.map((row) => row.evidenceId) } }, select: { id: true, title: true, fileName: true, careHomeId: true, category: true } }),
      this.prisma.complianceRequirement.findMany({ where: { organisationId, id: { in: rows.flatMap((row) => (row.suggestedRequirementId ? [row.suggestedRequirementId] : [])) } }, select: { id: true, reference: true, title: true } }),
      this.prisma.user.findMany({ where: { organisationId, id: { in: rows.flatMap((row) => (row.reviewedById ? [row.reviewedById] : [])) } }, select: { id: true, displayName: true } }),
    ]);
    const homes = await this.prisma.careHome.findMany({ where: { organisationId, id: { in: evidence.flatMap((entry) => (entry.careHomeId ? [entry.careHomeId] : [])) } }, select: { id: true, name: true } });
    const evidenceById = new Map(evidence.map((entry) => [entry.id, entry]));
    const requirementById = new Map(requirements.map((entry) => [entry.id, entry]));
    const reviewerById = new Map(reviewers.map((entry) => [entry.id, entry.displayName]));
    const homeById = new Map(homes.map((entry) => [entry.id, entry.name]));
    return rows.flatMap((row) => {
      const file = evidenceById.get(row.evidenceId);
      if (!file) return [];
      const requirement = row.suggestedRequirementId ? requirementById.get(row.suggestedRequirementId) : undefined;
      return [{
        id: row.id,
        evidenceId: row.evidenceId,
        evidenceTitle: file.title,
        fileName: file.fileName,
        careHomeId: file.careHomeId,
        careHomeName: file.careHomeId ? (homeById.get(file.careHomeId) ?? null) : null,
        currentCategory: file.category,
        suggestedCategory: row.suggestedCategory,
        suggestedTitle: row.suggestedTitle,
        suggestedRequirementId: row.suggestedRequirementId,
        suggestedRequirementReference: requirement?.reference ?? null,
        suggestedRequirementTitle: requirement?.title ?? null,
        confidence: row.confidence,
        status: row.status,
        provider: row.provider,
        createdAt: row.createdAt.toISOString(),
        reviewedByName: row.reviewedById ? (reviewerById.get(row.reviewedById) ?? null) : null,
        reviewedAt: row.reviewedAt?.toISOString() ?? null,
      }];
    });
  }
}

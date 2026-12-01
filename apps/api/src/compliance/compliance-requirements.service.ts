import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { ComplianceCategoryView, ComplianceRequirementView, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ComplianceTrailService } from '../activity/compliance-trail.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import { COMPLIANCE_ASSIGNMENT_ENTITY } from './constants/compliance.constants';
import { MAPPING_INCLUDE, connectMapping, describeRequirementChanges, setMapping, toMappingRefs } from './helpers/compliance.mapper';
import {
  AddAssignmentsDto,
  CategoryDto,
  CreateRequirementDto,
  UpdateAssignmentDto,
  UpdateCategoryDto,
  UpdateRequirementDto,
} from './dto/compliance.dto';

/** The requirement catalogue: categories, requirements and which homes each applies to. */
@Injectable()
export class ComplianceRequirementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly trail: ComplianceTrailService,
    private readonly references: ReferenceService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
  ) {}

  // ── categories ────────────────────────────────────────────────────────────
  async categories(organisationId: string): Promise<ComplianceCategoryView[]> {
    const rows = await this.prisma.complianceCategory.findMany({
      where: scopeToOrganisation(organisationId),
      orderBy: { name: 'asc' },
      include: { _count: { select: { requirements: true } } },
    });
    return rows.map((row) => ({ id: row.id, name: row.name, isActive: row.isActive, requirementCount: row._count.requirements }));
  }

  async createCategory(user: RequestUser, dto: CategoryDto): Promise<ComplianceCategoryView> {
    if (await this.prisma.complianceCategory.findFirst({ where: scopeToOrganisation(user.organisationId, { name: { equals: dto.name, mode: 'insensitive' } }) })) {
      throw new ConflictException('A category with this name already exists.');
    }
    const row = await this.prisma.complianceCategory.create({ data: { organisationId: user.organisationId, name: dto.name, createdBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'compliance.category.created', entityType: 'ComplianceCategory', entityId: row.id });
    return { id: row.id, name: row.name, isActive: row.isActive, requirementCount: 0 };
  }

  async updateCategory(user: RequestUser, id: string, dto: UpdateCategoryDto): Promise<ComplianceCategoryView> {
    const existing = await this.prisma.complianceCategory.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!existing) throw new NotFoundException('Category not found.');
    const row = await this.prisma.complianceCategory.update({ where: { id }, data: { ...dto, updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'compliance.category.updated', entityType: 'ComplianceCategory', entityId: id });
    return { id: row.id, name: row.name, isActive: row.isActive };
  }

  // ── requirements ──────────────────────────────────────────────────────────
  async create(user: RequestUser, dto: CreateRequirementDto): Promise<ComplianceRequirementView> {
    const careHomeIds = await this.resolveHomes(user, dto);
    if (!careHomeIds.length) throw new BadRequestException('The requirement does not apply to any care home yet.');
    for (const careHomeId of careHomeIds) this.access.assertHome(user, 'compliance:create', careHomeId);
    await this.validateReferences(user.organisationId, dto.categoryId, dto.ownerId, dto.responsibleDepartmentId);
    await this.validateMapping(user.organisationId, dto);

    const effectiveDate = new Date(dto.effectiveDate);
    const firstReview = effectiveDate > startOfUtcDay() ? effectiveDate : startOfUtcDay();
    const reference = await this.references.next(user.organisationId, 'COMP');
    const requirement = await this.prisma.$transaction(async (tx) => {
      const created = await tx.complianceRequirement.create({
        data: {
          organisationId: user.organisationId,
          reference,
          title: dto.title,
          requirementReference: dto.requirementReference,
          categoryId: dto.categoryId,
          description: dto.description,
          source: dto.source as never,
          sourceReference: dto.sourceReference,
          applicability: dto.applicability as never,
          responsibleDepartmentId: dto.responsibleDepartmentId,
          ownerId: dto.ownerId,
          frequency: dto.frequency as never,
          effectiveDate,
          evidenceRequired: dto.evidenceRequired,
          riskLevel: dto.riskLevel as never,
          cqcDomains: (dto.cqcDomains ?? []) as never,
          ...connectMapping(dto),
          notes: dto.notes,
          createdBy: CreatorHelper.resolve(user),
        },
      });
      await tx.complianceAssignment.createMany({
        data: careHomeIds.map((careHomeId) => ({
          organisationId: user.organisationId,
          requirementId: created.id,
          careHomeId,
          ownerId: dto.ownerId,
          nextReviewDate: firstReview,
          createdBy: CreatorHelper.resolve(user),
        })),
      });
      return created;
    });

    const assignments = await this.prisma.complianceAssignment.findMany({ where: { requirementId: requirement.id } });
    await Promise.all(assignments.map((assignment) => this.raiseReviewTask(user, requirement, assignment)));
    await this.trail.forRequirement(user, requirement.id, 'Requirement created');
    await this.audit.record(user, { action: 'compliance.requirement.created', entityType: 'ComplianceRequirement', entityId: requirement.id, metadata: { reference, homes: careHomeIds.length } });
    return this.get(user, requirement.id);
  }

  async get(user: RequestUser, id: string): Promise<ComplianceRequirementView> {
    const homeFilter = this.access.homeFilter(user, 'compliance:view');
    const row = await this.prisma.complianceRequirement.findFirst({
      where: { ...scopeToOrganisation(user.organisationId, { id }), assignments: { some: { deletedAt: null, ...homeFilter } } },
      include: {
        category: { select: { name: true } },
        ...MAPPING_INCLUDE,
        assignments: { where: { deletedAt: null, ...homeFilter }, include: { careHome: { select: { name: true } }, owner: { select: { displayName: true } }, reviews: { where: { approvalStatus: 'PENDING' }, select: { id: true } } } },
      },
    });
    if (!row) throw new NotFoundException('Requirement not found.');
    const owner = row.ownerId ? await this.prisma.user.findFirst({ where: { id: row.ownerId }, select: { displayName: true } }) : null;
    const today = startOfUtcDay();
    return {
      id: row.id,
      reference: row.reference,
      title: row.title,
      requirementReference: row.requirementReference,
      categoryId: row.categoryId,
      categoryName: row.category.name,
      description: row.description,
      source: row.source,
      sourceReference: row.sourceReference,
      applicability: row.applicability,
      responsibleDepartmentId: row.responsibleDepartmentId,
      ownerId: row.ownerId,
      ownerName: owner?.displayName ?? null,
      frequency: row.frequency,
      effectiveDate: row.effectiveDate.toISOString(),
      evidenceRequired: row.evidenceRequired,
      riskLevel: row.riskLevel,
      cqcDomains: row.cqcDomains,
      ...toMappingRefs(row),
      notes: row.notes,
      isActive: row.isActive,
      createdAt: row.createdAt.toISOString(),
      assignments: row.assignments.map((assignment) => ({
        id: assignment.id,
        careHomeId: assignment.careHomeId,
        careHomeName: assignment.careHome.name,
        ownerId: assignment.ownerId,
        ownerName: assignment.owner?.displayName ?? null,
        status: assignment.status,
        lastReviewedAt: assignment.lastReviewedAt?.toISOString() ?? null,
        nextReviewDate: assignment.nextReviewDate?.toISOString() ?? null,
        isOverdue: !!assignment.nextReviewDate && assignment.nextReviewDate < today && assignment.status !== 'NOT_APPLICABLE',
        pendingReviewId: assignment.reviews[0]?.id ?? null,
      })),
    };
  }

  async update(user: RequestUser, id: string, dto: UpdateRequirementDto): Promise<ComplianceRequirementView> {
    await this.requireEditable(user, id, 'compliance:edit');
    await this.validateReferences(user.organisationId, dto.categoryId, undefined, dto.responsibleDepartmentId);
    await this.validateMapping(user.organisationId, dto);
    const { qualityStatementIds, kloeIds, regulationIds, ...fields } = dto;
    const before = await this.prisma.complianceRequirement.findFirstOrThrow({ where: { id }, include: { category: { select: { name: true } } } });
    await this.prisma.complianceRequirement.update({
      where: { id },
      data: { ...(fields as object), ...setMapping({ qualityStatementIds, kloeIds, regulationIds }), updatedBy: CreatorHelper.resolve(user) } as never,
    });
    for (const change of describeRequirementChanges(before, fields)) await this.trail.forRequirement(user, id, change);
    if (qualityStatementIds || kloeIds || regulationIds) await this.trail.forRequirement(user, id, 'CQC and regulatory mapping updated');
    await this.audit.record(user, { action: 'compliance.requirement.updated', entityType: 'ComplianceRequirement', entityId: id });
    return this.get(user, id);
  }

  async archive(user: RequestUser, id: string): Promise<void> {
    await this.requireEditable(user, id, 'compliance:archive');
    await this.prisma.complianceRequirement.update({ where: { id }, data: { isActive: false, updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'compliance.requirement.archived', entityType: 'ComplianceRequirement', entityId: id });
  }

  // ── assignments ───────────────────────────────────────────────────────────
  async addAssignments(user: RequestUser, id: string, dto: AddAssignmentsDto): Promise<ComplianceRequirementView> {
    const requirement = await this.requireEditable(user, id, 'compliance:assign');
    const homes = await this.prisma.careHome.findMany({ where: scopeToOrganisation(user.organisationId, { id: { in: dto.careHomeIds } }), select: { id: true } });
    if (homes.length !== new Set(dto.careHomeIds).size) throw new BadRequestException('One of the selected care homes does not exist.');
    for (const home of homes) this.access.assertHome(user, 'compliance:assign', home.id);
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.ownerId]);

    const existing = await this.prisma.complianceAssignment.findMany({ where: { requirementId: id }, select: { careHomeId: true } });
    const known = new Set(existing.map((entry) => entry.careHomeId));
    const fresh = homes.filter((home) => !known.has(home.id));
    const firstReview = requirement.effectiveDate > startOfUtcDay() ? requirement.effectiveDate : startOfUtcDay();
    for (const home of fresh) {
      const assignment = await this.prisma.complianceAssignment.create({
        data: { organisationId: user.organisationId, requirementId: id, careHomeId: home.id, ownerId: dto.ownerId ?? requirement.ownerId, nextReviewDate: firstReview, createdBy: CreatorHelper.resolve(user) },
      });
      await this.raiseReviewTask(user, requirement, assignment);
    }
    await this.audit.record(user, { action: 'compliance.requirement.assigned', entityType: 'ComplianceRequirement', entityId: id, metadata: { homes: fresh.length } });
    return this.get(user, id);
  }

  async updateAssignment(user: RequestUser, assignmentId: string, dto: UpdateAssignmentDto) {
    const assignment = await this.requireAssignment(user, assignmentId);
    this.access.assertHome(user, 'compliance:assign', assignment.careHomeId);
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.ownerId]);
    await this.prisma.complianceAssignment.update({
      where: { id: assignmentId },
      data: { ownerId: dto.ownerId, nextReviewDate: dto.nextReviewDate ? new Date(dto.nextReviewDate) : undefined, updatedBy: CreatorHelper.resolve(user) },
    });
    if (dto.ownerId !== undefined && dto.ownerId !== assignment.ownerId) {
      const names = await this.prisma.user.findMany({ where: { id: { in: [assignment.ownerId, dto.ownerId].filter((value): value is string => !!value) } }, select: { id: true, displayName: true } });
      const nameOf = (userId: string | null) => (userId ? names.find((entry) => entry.id === userId)?.displayName ?? 'Unknown' : 'nobody');
      await this.trail.forAssignment(user, assignmentId, `Responsible person changed from ${nameOf(assignment.ownerId)} to ${nameOf(dto.ownerId ?? null)}`);
    }
    if (dto.nextReviewDate) await this.trail.forAssignment(user, assignmentId, `Next review date set to ${dto.nextReviewDate.slice(0, 10)}`);
    if (dto.ownerId !== undefined) {
      await this.prisma.task.updateMany({
        where: { sourceType: COMPLIANCE_ASSIGNMENT_ENTITY, sourceId: assignmentId, type: 'COMPLIANCE_REVIEW', status: { in: ['OPEN', 'IN_PROGRESS'] } },
        data: { assigneeId: dto.ownerId },
      });
      if (dto.ownerId) {
        await this.notifications.notify(user.organisationId, [dto.ownerId], { type: 'compliance.assigned', title: 'You are now responsible for a compliance requirement', link: `/compliance/detail/?id=${assignmentId}` });
      }
    }
    await this.audit.record(user, { action: 'compliance.assignment.updated', entityType: 'ComplianceAssignment', entityId: assignmentId, careHomeId: assignment.careHomeId });
    return this.get(user, assignment.requirementId);
  }

  async removeAssignment(user: RequestUser, assignmentId: string): Promise<void> {
    const assignment = await this.requireAssignment(user, assignmentId);
    this.access.assertHome(user, 'compliance:archive', assignment.careHomeId);
    await this.prisma.complianceAssignment.delete({ where: { id: assignmentId }, data: { deletedBy: CreatorHelper.resolve(user) } } as never);
    await this.prisma.task.updateMany({
      where: { sourceType: COMPLIANCE_ASSIGNMENT_ENTITY, sourceId: assignmentId, status: { in: ['OPEN', 'IN_PROGRESS'] } },
      data: { status: 'CANCELLED' },
    });
    await this.audit.record(user, { action: 'compliance.assignment.removed', entityType: 'ComplianceAssignment', entityId: assignmentId, careHomeId: assignment.careHomeId });
  }

  /** Raises the review task for one home's assignment and tells the owner. */
  async raiseReviewTask(actor: RequestUser | undefined, requirement: { title: string; reference: string }, assignment: { id: string; organisationId: string; careHomeId: string; ownerId: string | null; nextReviewDate: Date | null }) {
    if (!assignment.ownerId) return;
    await this.tasks.createRecord(assignment.organisationId, {
      type: 'COMPLIANCE_REVIEW',
      title: `Review: ${requirement.title}`,
      description: `Compliance requirement ${requirement.reference}`,
      careHomeId: assignment.careHomeId,
      assigneeId: assignment.ownerId,
      dueDate: assignment.nextReviewDate,
      sourceType: COMPLIANCE_ASSIGNMENT_ENTITY,
      sourceId: assignment.id,
    }, actor);
    await this.notifications.notify(assignment.organisationId, [assignment.ownerId], {
      type: 'compliance.review.due',
      title: 'A compliance review is assigned to you',
      body: requirement.title,
      link: `/compliance/detail/?id=${assignment.id}`,
    });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** Expands applicability into the concrete list of homes. */
  private async resolveHomes(user: RequestUser, dto: CreateRequirementDto): Promise<string[]> {
    const base = scopeToOrganisation(user.organisationId);
    let homes: Array<{ id: string }> = [];
    if (dto.applicability === 'ORGANISATION') {
      homes = await this.prisma.careHome.findMany({ where: { ...base, operatingStatus: { not: 'CLOSED' } }, select: { id: true } });
    } else if (dto.applicability === 'REGION') {
      if (!dto.regionIds?.length) throw new BadRequestException('Choose at least one region.');
      homes = await this.prisma.careHome.findMany({ where: { ...base, regionId: { in: dto.regionIds }, operatingStatus: { not: 'CLOSED' } }, select: { id: true } });
    } else {
      if (!dto.careHomeIds?.length) throw new BadRequestException('Choose at least one care home.');
      homes = await this.prisma.careHome.findMany({ where: { ...base, id: { in: dto.careHomeIds } }, select: { id: true } });
      if (homes.length !== new Set(dto.careHomeIds).size) throw new BadRequestException('One of the selected care homes does not exist.');
    }
    return homes.map((home) => home.id);
  }

  /** Every linked statement, KLOE and regulation must exist in this organisation. */
  private async validateMapping(organisationId: string, dto: { qualityStatementIds?: string[]; kloeIds?: string[]; regulationIds?: string[] }) {
    const checks: Array<[string[] | undefined, () => Promise<number>, string]> = [
      [dto.qualityStatementIds, () => this.prisma.qualityStatement.count({ where: scopeToOrganisation(organisationId, { id: { in: dto.qualityStatementIds }, isActive: true }) }), 'quality statement'],
      [dto.kloeIds, () => this.prisma.kloe.count({ where: scopeToOrganisation(organisationId, { id: { in: dto.kloeIds }, isActive: true }) }), 'KLOE'],
      [dto.regulationIds, () => this.prisma.regulation.count({ where: scopeToOrganisation(organisationId, { id: { in: dto.regulationIds }, isActive: true }) }), 'regulation'],
    ];
    for (const [ids, count, label] of checks) {
      if (ids?.length && (await count()) !== new Set(ids).size) throw new BadRequestException(`One of the selected ${label}s does not exist.`);
    }
  }

  private async validateReferences(organisationId: string, categoryId?: string, ownerId?: string, departmentId?: string) {
    if (categoryId && !(await this.prisma.complianceCategory.findFirst({ where: scopeToOrganisation(organisationId, { id: categoryId, isActive: true }) }))) {
      throw new BadRequestException('That category does not exist.');
    }
    await assertUsersBelongToOrganisation(this.prisma, organisationId, [ownerId]);
    if (departmentId && !(await this.prisma.department.findFirst({ where: scopeToOrganisation(organisationId, { id: departmentId }) }))) {
      throw new BadRequestException('That department does not exist.');
    }
  }

  /** The requirement, provided the user holds the permission in at least one of its homes. */
  private async requireEditable(user: RequestUser, id: string, key: 'compliance:edit' | 'compliance:assign' | 'compliance:archive') {
    const requirement = await this.prisma.complianceRequirement.findFirst({
      where: scopeToOrganisation(user.organisationId, { id }),
      include: { assignments: { select: { careHomeId: true } } },
    });
    if (!requirement) throw new NotFoundException('Requirement not found.');
    const scope = this.access.scope(user, key);
    if (!scope.all && !requirement.assignments.some((assignment) => scope.homeIds.includes(assignment.careHomeId))) {
      throw new ForbiddenException('You do not have access to this requirement.');
    }
    return requirement;
  }

  private async requireAssignment(user: RequestUser, id: string) {
    const assignment = await this.prisma.complianceAssignment.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!assignment) throw new NotFoundException('Compliance record not found.');
    return assignment;
  }
}

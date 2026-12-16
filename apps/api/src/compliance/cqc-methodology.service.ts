import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { DEFAULT_CQC_RATING_RULES, normaliseRatingRules, type CqcMethodologyView, type CqcRatingRules, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CreateMethodologyDto, UpdateMethodologyDto } from './dto/cqc-assessment.dto';

const toView = (row: { id: string; name: string; version: number; status: string; rules: unknown; notes: string | null; activatedAt: Date | null; createdAt: Date }): CqcMethodologyView => ({
  id: row.id, name: row.name, version: row.version, status: row.status as CqcMethodologyView['status'], rules: normaliseRatingRules(row.rules),
  notes: row.notes, activatedAt: row.activatedAt?.toISOString() ?? null, createdAt: row.createdAt.toISOString(),
});

/**
 * The rules the rating engine follows, kept as numbered versions. One version is active; editing means drafting a new
 * one, so every rating can point at the exact rules that produced it. Until an administrator activates one, the
 * built-in defaults apply (version 0).
 */
@Injectable()
export class CqcMethodologyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** The version in force. With none activated, the built-in defaults. */
  async active(organisationId: string): Promise<{ version: number; name: string; rules: CqcRatingRules }> {
    const row = await this.prisma.cqcRatingMethodology.findFirst({ where: { organisationId, status: 'ACTIVE' }, orderBy: { version: 'desc' } });
    return row ? { version: row.version, name: row.name, rules: normaliseRatingRules(row.rules) } : { version: 0, name: 'Built-in defaults', rules: DEFAULT_CQC_RATING_RULES };
  }

  async list(organisationId: string): Promise<{ active: { version: number; name: string; rules: CqcRatingRules }; versions: CqcMethodologyView[] }> {
    const rows = await this.prisma.cqcRatingMethodology.findMany({ where: scopeToOrganisation(organisationId), orderBy: { version: 'desc' } });
    return { active: await this.active(organisationId), versions: rows.map(toView) };
  }

  async create(user: RequestUser, dto: CreateMethodologyDto): Promise<CqcMethodologyView> {
    this.assertSensible(dto.rules as unknown as CqcRatingRules);
    const last = await this.prisma.cqcRatingMethodology.findFirst({ where: scopeToOrganisation(user.organisationId), orderBy: { version: 'desc' }, select: { version: true } });
    const row = await this.prisma.cqcRatingMethodology.create({
      data: { organisationId: user.organisationId, name: dto.name, version: (last?.version ?? 0) + 1, status: 'DRAFT', rules: dto.rules as never, notes: dto.notes, createdBy: CreatorHelper.resolve(user) },
    });
    await this.audit.record(user, { action: 'cqc.methodology.drafted', entityType: 'CqcRatingMethodology', entityId: row.id, metadata: { version: row.version } });
    return toView(row);
  }

  async update(user: RequestUser, id: string, dto: UpdateMethodologyDto): Promise<CqcMethodologyView> {
    const row = await this.require(user.organisationId, id);
    if (row.status !== 'DRAFT') throw new ConflictException('Only a draft can be edited. Create a new version to change the rules.');
    if (dto.rules) this.assertSensible(dto.rules as unknown as CqcRatingRules);
    const updated = await this.prisma.cqcRatingMethodology.update({ where: { id }, data: { name: dto.name, notes: dto.notes, rules: dto.rules as never } });
    await this.audit.record(user, { action: 'cqc.methodology.edited', entityType: 'CqcRatingMethodology', entityId: id, metadata: { version: row.version } });
    return toView(updated);
  }

  /** Makes a draft the version in force and retires the one it replaces. Ratings already given keep the version they used. */
  async activate(user: RequestUser, id: string): Promise<CqcMethodologyView> {
    const row = await this.require(user.organisationId, id);
    if (row.status === 'ACTIVE') throw new ConflictException('This version is already active.');
    if (row.status === 'RETIRED') throw new ConflictException('A retired version cannot be activated again. Create a new version from it instead.');
    const [, activated] = await this.prisma.$transaction([
      this.prisma.cqcRatingMethodology.updateMany({ where: { organisationId: user.organisationId, status: 'ACTIVE' }, data: { status: 'RETIRED' } }),
      this.prisma.cqcRatingMethodology.update({ where: { id }, data: { status: 'ACTIVE', activatedAt: new Date() } }),
    ]);
    await this.audit.record(user, { action: 'cqc.methodology.activated', entityType: 'CqcRatingMethodology', entityId: id, metadata: { version: row.version } });
    return toView(activated);
  }

  /** Goes back to the rules of an earlier version. Ratings already given keep the version they used; new ones use these. */
  async revert(user: RequestUser, id: string): Promise<CqcMethodologyView> {
    const row = await this.require(user.organisationId, id);
    if (row.status === 'ACTIVE') throw new ConflictException('This version is already active.');
    if (row.status !== 'RETIRED') throw new ConflictException('Only a version that was in use before can be reverted to. Activate a draft instead.');
    const [, restored] = await this.prisma.$transaction([
      this.prisma.cqcRatingMethodology.updateMany({ where: { organisationId: user.organisationId, status: 'ACTIVE' }, data: { status: 'RETIRED' } }),
      this.prisma.cqcRatingMethodology.update({ where: { id }, data: { status: 'ACTIVE', activatedAt: new Date() } }),
    ]);
    await this.audit.record(user, { action: 'cqc.methodology.reverted', entityType: 'CqcRatingMethodology', entityId: id, metadata: { version: row.version } });
    return toView(restored);
  }

  private async require(organisationId: string, id: string) {
    const row = await this.prisma.cqcRatingMethodology.findFirst({ where: scopeToOrganisation(organisationId, { id }) });
    if (!row) throw new NotFoundException('Rating methodology not found.');
    return row;
  }

  /** The thresholds must run from best to worst, or the ratings would contradict themselves. */
  private assertSensible(rules: CqcRatingRules) {
    const { outstandingMinScore, goodMinScore, requiresImprovementMinScore } = rules.criteria;
    if (!(outstandingMinScore > goodMinScore && goodMinScore > requiresImprovementMinScore)) {
      throw new BadRequestException('The scores for Outstanding, Good and Requires improvement must go from highest to lowest.');
    }
    const { outstandingAbovePercent, goodFromPercent, requiresImprovementFromPercent } = rules.scoring;
    if (!(outstandingAbovePercent >= goodFromPercent && goodFromPercent > requiresImprovementFromPercent)) {
      throw new BadRequestException('The percentages for Outstanding, Good and Requires improvement must go from highest to lowest.');
    }
  }
}

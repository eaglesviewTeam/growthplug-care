import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { hasPermission, type DietaryEntryView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ListDietaryDto, SaveDietaryProfileDto } from './dto/catering.dto';
import { DIETARY_RESIDENT_SELECT, SPECIAL_DIET_PROFILE_FILTER, toDietaryEntry, type DietaryResidentRow } from './helpers/dietary.helper';

/** Statuses of people who can have a diet recorded ahead of, or during, their stay. */
const PROFILABLE_STATUSES = ['ASSESSMENT', 'OFFERED', 'ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'] as never[];
const ACCESS_DETAIL = 'Kitchen dietary list';

/**
 * What the kitchen needs to know about residents: a first name and initial, the room and the diet.
 * It reads the resident table itself but selects only those columns, and every read is written to the
 * resident's access history so the resident record shows who has looked.
 */
@Injectable()
export class DietaryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, query: ListDietaryDto): Promise<Paginated<DietaryEntryView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'catering:view')),
      status: 'ADMITTED' as never,
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.allergen ? { dietaryProfile: { is: { allergens: { has: query.allergen } } } } : {}),
      ...(query.specialOnly === 'true' ? { dietaryProfile: { is: SPECIAL_DIET_PROFILE_FILTER } } : {}),
      ...(query.missingProfile === 'true' ? { dietaryProfile: { is: null } } : {}),
      ...(query.search?.trim()
        ? { OR: [{ firstName: { contains: query.search.trim(), mode: 'insensitive' as const } }, { lastName: { contains: query.search.trim(), mode: 'insensitive' as const } }, { room: { name: { contains: query.search.trim(), mode: 'insensitive' as const } } }] }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.resident.findMany({ where, select: DIETARY_RESIDENT_SELECT, orderBy: [{ careHome: { name: 'asc' } }, { room: { name: 'asc' } }, { lastName: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.resident.count({ where }),
    ]);
    await this.logAccess(user, rows.map((row) => row.id), ACCESS_DETAIL);
    return Pagination.of(rows.map((row) => toDietaryEntry(row)), total, query) as unknown as Paginated<DietaryEntryView>;
  }

  async get(user: RequestUser, residentId: string): Promise<DietaryEntryView> {
    const row = await this.prisma.resident.findFirst({
      where: { ...scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'catering:view')), id: residentId, status: { in: PROFILABLE_STATUSES } },
      select: DIETARY_RESIDENT_SELECT,
    });
    if (!row) throw new NotFoundException('Resident not found.');
    await this.logAccess(user, [row.id], 'Dietary profile viewed');
    return toDietaryEntry(row);
  }

  /** Replaces the profile. Kitchen managers and resident managers may both keep it up to date. */
  async save(user: RequestUser, residentId: string, dto: SaveDietaryProfileDto): Promise<DietaryEntryView> {
    const resident = await this.prisma.resident.findFirst({ where: scopeToOrganisation(user.organisationId, { id: residentId, status: { in: PROFILABLE_STATUSES } }), select: { id: true, careHomeId: true } });
    const canEdit = !!resident && (hasPermission(user.access, 'catering:edit', resident.careHomeId) || hasPermission(user.access, 'resident:edit', resident.careHomeId));
    // A person who may not edit is told the resident does not exist, so ids are not confirmed to them.
    if (!resident || !canEdit) throw new NotFoundException('Resident not found.');
    const data = {
      dietType: dto.dietType?.trim() || null,
      textureLevel: dto.textureLevel ?? null,
      fluidLevel: dto.fluidLevel ?? null,
      allergens: [...new Set((dto.allergens ?? []).map((value) => value.trim()).filter(Boolean))],
      likes: dto.likes?.trim() || null,
      dislikes: dto.dislikes?.trim() || null,
      supportNeeded: dto.supportNeeded?.trim() || null,
      isVegetarian: dto.isVegetarian ?? false,
      isHalal: dto.isHalal ?? false,
      notes: dto.notes?.trim() || null,
      reviewedAt: new Date(),
    };
    await this.prisma.residentDietaryProfile.upsert({
      where: { residentId },
      create: { organisationId: user.organisationId, careHomeId: resident.careHomeId, residentId, ...data, createdBy: CreatorHelper.resolve(user) },
      update: { ...data, updatedBy: CreatorHelper.resolve(user) },
    });
    await this.logAccess(user, [residentId], 'Dietary profile updated', 'DIETARY_UPDATED');
    await this.auditLog.record(user, { action: 'catering.dietary.updated', entityType: 'ResidentDietaryProfile', entityId: residentId, careHomeId: resident.careHomeId });
    const row = await this.prisma.resident.findFirst({ where: { id: residentId }, select: DIETARY_RESIDENT_SELECT });
    return toDietaryEntry(row as DietaryResidentRow);
  }

  /** Every admitted resident in the homes with their diet, for the meal schedule and conflict checks. */
  residentsForPlanning(organisationId: string, careHomeIds: string[]): Promise<DietaryResidentRow[]> {
    return this.prisma.resident.findMany({ where: { organisationId, status: 'ADMITTED' as never, careHomeId: { in: careHomeIds } }, select: DIETARY_RESIDENT_SELECT });
  }

  /** One history entry per resident shown, in a single write. */
  async logAccess(user: RequestUser, residentIds: string[], detail: string, action = 'DIETARY_VIEWED'): Promise<void> {
    const ids = [...new Set(residentIds)];
    if (!ids.length) return;
    await this.prisma.residentAccessEntry.createMany({ data: ids.map((residentId) => ({ organisationId: user.organisationId, residentId, userId: user.id, userName: user.name, action, detail })) });
  }
}

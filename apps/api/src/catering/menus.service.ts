import { ConflictException, ForbiddenException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { MEAL_TYPES, MENU_STATUSES, type MenuDetail, type MenuSummary, type Paginated, type PermissionKey, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { MENU_ENTITY } from './constants/catering.constants';
import { CreateMenuDto, ListMenusDto, SaveMenuItemsDto, UpdateMenuDto } from './dto/catering.dto';
import { MENU_SUMMARY_INCLUDE, toMenuItemView, toMenuSummary } from './helpers/catering.mapper';
import { assertCanPublish, assertEditable, assertValidItems } from './helpers/menu.helper';

const mealOrder = (meal: string) => MEAL_TYPES.indexOf(meal as never);

/** Menus: drafted, filled in week by week, published, and archived when replaced. */
@Injectable()
export class MenusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
  ) {}

  async list(user: RequestUser, query: ListMenusDto): Promise<Paginated<MenuSummary>> {
    const where = {
      AND: [
        this.visibleTo(user),
        enumFilter(query.status, MENU_STATUSES, 'status'),
        query.careHomeId ? { OR: [{ careHomeId: query.careHomeId }, { careHomeId: null }] } : {},
        searchFilter(query.search, ['name']),
      ],
    };
    const [rows, total] = await Promise.all([
      this.prisma.menu.findMany({ where, include: MENU_SUMMARY_INCLUDE, orderBy: [{ startDate: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.menu.count({ where }),
    ]);
    return Pagination.of(rows.map(toMenuSummary), total, query) as unknown as Paginated<MenuSummary>;
  }

  async get(user: RequestUser, id: string): Promise<MenuDetail> {
    const row = await this.prisma.menu.findFirst({ where: { AND: [this.visibleTo(user), { id }] }, include: { ...MENU_SUMMARY_INCLUDE, items: true } });
    if (!row) throw new NotFoundException('Menu not found.');
    const items = [...row.items].sort((a, b) => a.weekNumber - b.weekNumber || a.dayOfWeek - b.dayOfWeek || mealOrder(a.mealType) - mealOrder(b.mealType)).map(toMenuItemView);
    return {
      ...toMenuSummary(row),
      items,
      permissions: { canEdit: row.status === 'DRAFT' && this.can(user, 'catering:edit', row.careHomeId), canPublish: row.status === 'DRAFT' && this.can(user, 'catering:publish', row.careHomeId) },
    };
  }

  async create(user: RequestUser, dto: CreateMenuDto): Promise<MenuDetail> {
    this.assertCan(user, 'catering:create', dto.careHomeId ?? null);
    if (dto.careHomeId) {
      const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
      if (!home) throw new BadRequestException('That care home does not exist.');
    }
    const startDate = new Date(dto.startDate);
    const endDate = dto.endDate ? new Date(dto.endDate) : null;
    if (endDate && endDate.getTime() < startDate.getTime()) throw new BadRequestException('The menu cannot end before it starts.');
    const row = await this.prisma.menu.create({
      data: { organisationId: user.organisationId, careHomeId: dto.careHomeId ?? null, name: dto.name.trim(), startDate, endDate, cycleWeeks: dto.cycleWeeks ?? 1, createdBy: CreatorHelper.resolve(user) },
    });
    await this.auditLog.record(user, { action: 'catering.menu.created', entityType: MENU_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateMenuDto): Promise<MenuDetail> {
    const row = await this.requireRow(user, id);
    this.assertCan(user, 'catering:edit', row.careHomeId);
    assertEditable(row.status);
    const startDate = dto.startDate ? new Date(dto.startDate) : row.startDate;
    const endDate = dto.clearEndDate ? null : dto.endDate ? new Date(dto.endDate) : row.endDate;
    if (endDate && endDate.getTime() < startDate.getTime()) throw new BadRequestException('The menu cannot end before it starts.');
    const cycleWeeks = dto.cycleWeeks ?? row.cycleWeeks;
    if (cycleWeeks < row.cycleWeeks) {
      const beyond = await this.prisma.menuItem.count({ where: { menuId: id, weekNumber: { gt: cycleWeeks } } });
      if (beyond) throw new ConflictException('Remove the dishes in the later weeks before shortening the cycle.');
    }
    await this.prisma.menu.update({ where: { id }, data: { name: dto.name?.trim(), startDate, endDate, cycleWeeks, updatedBy: CreatorHelper.resolve(user) } });
    await this.auditLog.record(user, { action: 'catering.menu.updated', entityType: MENU_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** Replaces every dish on a draft menu with the ones sent, so the editor can save the whole grid at once. */
  async saveItems(user: RequestUser, id: string, dto: SaveMenuItemsDto): Promise<MenuDetail> {
    const row = await this.requireRow(user, id);
    this.assertCan(user, 'catering:edit', row.careHomeId);
    assertEditable(row.status);
    assertValidItems(row.cycleWeeks, dto.items);
    await this.prisma.$transaction([
      this.prisma.menuItem.deleteMany({ where: { menuId: id } }),
      this.prisma.menuItem.createMany({
        data: dto.items.map((item) => ({
          organisationId: row.organisationId,
          menuId: id,
          weekNumber: item.weekNumber,
          dayOfWeek: item.dayOfWeek,
          mealType: item.mealType as never,
          name: item.name.trim(),
          description: item.description?.trim() || null,
          allergens: [...new Set(item.allergens ?? [])],
          dietaryTags: [...new Set(item.dietaryTags ?? [])],
        })),
      }),
    ]);
    await this.auditLog.record(user, { action: 'catering.menu.items_saved', entityType: MENU_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { items: dto.items.length } });
    return this.get(user, id);
  }

  /** Publishing takes the menu live and archives the one it replaces for the same home. */
  async publish(user: RequestUser, id: string): Promise<MenuDetail> {
    const row = await this.requireRow(user, id);
    this.assertCan(user, 'catering:publish', row.careHomeId);
    const items = await this.prisma.menuItem.findMany({ where: { menuId: id }, select: { weekNumber: true, dayOfWeek: true, name: true } });
    assertCanPublish(row, items);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.menu.updateMany({ where: { organisationId: user.organisationId, careHomeId: row.careHomeId, status: 'PUBLISHED', id: { not: id } }, data: { status: 'ARCHIVED' } }),
      this.prisma.menu.update({ where: { id }, data: { status: 'PUBLISHED', publishedAt: now, publishedById: user.id, updatedBy: CreatorHelper.resolve(user) } }),
    ]);
    await this.activity.add(user, user.organisationId, MENU_ENTITY, id, 'Published', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'catering.menu.published', entityType: MENU_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async archive(user: RequestUser, id: string): Promise<MenuDetail> {
    const row = await this.requireRow(user, id);
    this.assertCan(user, 'catering:publish', row.careHomeId);
    if (row.status === 'ARCHIVED') throw new ConflictException('This menu is already archived.');
    await this.prisma.menu.update({ where: { id }, data: { status: 'ARCHIVED', updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, MENU_ENTITY, id, 'Archived', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'catering.menu.archived', entityType: MENU_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** A menu for one home needs the permission in that home. An all-homes menu needs it organisation-wide. */
  private can(user: RequestUser, key: PermissionKey, careHomeId: string | null): boolean {
    return careHomeId ? this.hasHome(user, key, careHomeId) : user.access.organisation.includes(key);
  }

  private hasHome(user: RequestUser, key: PermissionKey, careHomeId: string): boolean {
    return user.access.organisation.includes(key) || (user.access.homes[careHomeId] ?? []).includes(key);
  }

  private assertCan(user: RequestUser, key: PermissionKey, careHomeId: string | null): void {
    if (!this.can(user, key, careHomeId)) throw new ForbiddenException(careHomeId ? 'You do not have access to this care home.' : 'Menus for every home need organisation-wide access.');
  }

  /** Menus for the user's homes, plus the all-homes menus everyone can read. */
  private visibleTo(user: RequestUser) {
    const scope = this.access.scope(user, 'catering:view');
    return scopeToOrganisation(user.organisationId, scope.all ? {} : { OR: [{ careHomeId: null }, { careHomeId: { in: scope.homeIds } }] });
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.menu.findFirst({ where: { AND: [this.visibleTo(user), { id }] } });
    if (!row) throw new NotFoundException('Menu not found.');
    return row;
  }
}

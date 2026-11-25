import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { fromPence, toPence, type BudgetLineView, type Paginated, type RefreshActualsResult, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ProcurementSpendService } from '../procurement/procurement-spend.service';
import { BUDGET_ENTITY, MAXIMUM_REFRESH_LINES } from './constants/business.constants';
import { ListBudgetsDto, RefreshActualsDto, SaveBudgetDto, UpdateBudgetDto } from './dto/business.dto';
import { canActOn, homeOrOrganisationWhere } from './helpers/business-scope.helper';
import { HOME_NAME, toBudgetView } from './helpers/business.mapper';
import { financialYearRange, monthRangeInYear } from './helpers/run-rate.helper';

/** Budget against actual spend, per home or for the whole organisation, by category and financial year. */
@Injectable()
export class BusinessBudgetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly spend: ProcurementSpendService,
  ) {}

  async list(user: RequestUser, query: ListBudgetsDto): Promise<Paginated<BudgetLineView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...homeOrOrganisationWhere(user, 'business:view'),
      ...(query.financialYear ? { financialYear: query.financialYear } : {}),
      ...(query.careHomeId === 'organisation' ? { careHomeId: null } : query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...searchFilter(query.search, ['category', 'notes']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.budgetLine.findMany({ where, include: HOME_NAME, orderBy: [{ financialYear: 'desc' }, { category: 'asc' }, { month: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.budgetLine.count({ where }),
    ]);
    return Pagination.of(rows.map(toBudgetView), total, query) as unknown as Paginated<BudgetLineView>;
  }

  async create(user: RequestUser, dto: SaveBudgetDto): Promise<BudgetLineView> {
    this.assertCanEdit(user, dto.careHomeId ?? null);
    if (dto.careHomeId && !(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } }))) {
      throw new BadRequestException('That care home does not exist.');
    }
    const existing = await this.prisma.budgetLine.findMany({ where: { organisationId: user.organisationId, careHomeId: dto.careHomeId ?? null, financialYear: dto.financialYear, category: dto.category }, select: { month: true } });
    // A category is budgeted either for the whole year or month by month, never both, or the totals would double count.
    if (dto.month == null && existing.length) throw new ConflictException('This category already has a budget for that year. Edit it instead.');
    if (dto.month != null && existing.some((line) => line.month == null)) throw new ConflictException('This category already has a whole-year budget. Edit that one instead.');
    if (dto.month != null && existing.some((line) => line.month === dto.month)) throw new ConflictException('This category already has a budget for that month.');
    const row = await this.prisma.budgetLine.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId ?? null,
        financialYear: dto.financialYear,
        month: dto.month ?? null,
        category: dto.category,
        budgetAmount: fromPence(toPence(dto.budgetAmount)),
        actualAmount: fromPence(toPence(dto.actualAmount ?? 0)),
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
      include: HOME_NAME,
    });
    await this.auditLog.record(user, { action: 'budget.created', entityType: BUDGET_ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { financialYear: row.financialYear, category: row.category } });
    return toBudgetView(row);
  }

  async update(user: RequestUser, id: string, dto: UpdateBudgetDto): Promise<BudgetLineView> {
    const row = await this.require(user, id);
    this.assertCanEdit(user, row.careHomeId);
    const updated = await this.prisma.budgetLine.update({
      where: { id },
      data: {
        budgetAmount: dto.budgetAmount === undefined ? undefined : fromPence(toPence(dto.budgetAmount)),
        actualAmount: dto.actualAmount === undefined ? undefined : fromPence(toPence(dto.actualAmount)),
        notes: dto.notes?.trim(),
        updatedBy: CreatorHelper.resolve(user),
      },
      include: HOME_NAME,
    });
    await this.auditLog.record(user, {
      action: 'budget.updated',
      entityType: BUDGET_ENTITY,
      entityId: id,
      careHomeId: row.careHomeId,
      metadata: { category: row.category, financialYear: row.financialYear, budgetBefore: Number(row.budgetAmount.toString()), actualBefore: Number(row.actualAmount.toString()), budgetAfter: Number(updated.budgetAmount.toString()), actualAfter: Number(updated.actualAmount.toString()) },
    });
    return toBudgetView(updated);
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const row = await this.require(user, id);
    this.assertCanEdit(user, row.careHomeId);
    await this.prisma.budgetLine.hardDeleteOne({ where: { id } });
    await this.auditLog.record(user, { action: 'budget.deleted', entityType: BUDGET_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { category: row.category, financialYear: row.financialYear, budgetAmount: Number(row.budgetAmount.toString()) } });
  }

  /**
   * Replaces the entered actuals with what was received against purchase orders, for the lines the person may edit
   * and that have received orders. It only runs when asked: entered figures are never overwritten silently.
   */
  async refreshFromProcurement(user: RequestUser, dto: RefreshActualsDto): Promise<RefreshActualsResult> {
    const lines = await this.prisma.budgetLine.findMany({
      where: { ...scopeToOrganisation(user.organisationId), ...homeOrOrganisationWhere(user, 'business:view'), financialYear: dto.financialYear, ...(dto.careHomeId ? { careHomeId: dto.careHomeId } : {}) },
      take: MAXIMUM_REFRESH_LINES,
    });
    const { start, end } = financialYearRange(dto.financialYear);
    const received = await this.spend.receivedValues(user.organisationId, { careHomeIds: null, from: start, to: end });
    let updated = 0;
    let skipped = 0;
    for (const line of lines) {
      if (!canActOn(user, 'business:edit', line.careHomeId)) {
        skipped++;
        continue;
      }
      const range = line.month ? monthRangeInYear(dto.financialYear, line.month) : { start, end };
      const pence = received
        .filter((value) => value.category === line.category && (!line.careHomeId || value.careHomeId === line.careHomeId) && value.receivedAt >= range.start && value.receivedAt < range.end)
        .reduce((sum, value) => sum + value.pence, 0);
      // A line whose category has no received orders keeps what was entered: other spend is not tracked through purchase orders.
      if (pence === 0 || toPence(line.actualAmount.toString()) === pence) {
        skipped++;
        continue;
      }
      await this.prisma.budgetLine.update({ where: { id: line.id }, data: { actualAmount: fromPence(pence), updatedBy: CreatorHelper.resolve(user) } });
      updated++;
    }
    await this.auditLog.record(user, { action: 'budget.refreshed_from_procurement', entityType: BUDGET_ENTITY, metadata: { financialYear: dto.financialYear, updated, skipped } });
    return { updated, skipped };
  }

  private assertCanEdit(user: RequestUser, careHomeId: string | null) {
    if (!canActOn(user, 'business:edit', careHomeId)) {
      throw new ForbiddenException(careHomeId ? 'You do not have access to this care home.' : 'Only organisation-wide finance users can change organisation-wide budgets.');
    }
  }

  private async require(user: RequestUser, id: string) {
    const row = await this.prisma.budgetLine.findFirst({ where: { ...scopeToOrganisation(user.organisationId), ...homeOrOrganisationWhere(user, 'business:view'), id } });
    if (!row) throw new NotFoundException('Budget line not found.');
    return row;
  }
}

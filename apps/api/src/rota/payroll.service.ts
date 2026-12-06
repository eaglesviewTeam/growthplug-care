import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { OvertimeCategoryView, PayrollExport, ReportColumn, ReportRow, RequestUser, StaffContractView } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { toCsv } from '../reports/helpers/csv.helper';
import { OvertimeCategoryDto, PayrollExportDto, StaffContractDto } from './dto/timesheet.dto';
import { asHours, estimatedPay } from './helpers/timesheet.helper';
import { RotaEligibilityService } from './rota-eligibility.service';
import { RotaHomeService } from './rota-home.service';
import { TimesheetViewService } from './timesheet-view.service';

const PAYROLL_ROW_CAP = 20_000;
const PAYROLL_COLUMNS: ReportColumn[] = [
  { key: 'employeeId', label: 'Employee ID', kind: 'text' }, { key: 'name', label: 'Employee', kind: 'text' }, { key: 'date', label: 'Date', kind: 'date' },
  { key: 'shift', label: 'Shift', kind: 'text' }, { key: 'scheduled', label: 'Scheduled hours', kind: 'number' }, { key: 'actual', label: 'Actual hours', kind: 'number' },
  { key: 'payable', label: 'Payable hours', kind: 'number' }, { key: 'overtime', label: 'Overtime hours', kind: 'number' }, { key: 'category', label: 'Overtime category', kind: 'text' },
  { key: 'multiplier', label: 'Overtime multiplier', kind: 'number' }, { key: 'rate', label: 'Hourly rate', kind: 'number' }, { key: 'pay', label: 'Estimated pay', kind: 'number' },
  { key: 'absent', label: 'Absent', kind: 'text' }, { key: 'reference', label: 'Timesheet reference', kind: 'text' },
];

/** Overtime categories, contract details and the file handed to payroll. */
@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly homes: RotaHomeService,
    private readonly eligibility: RotaEligibilityService,
    private readonly views: TimesheetViewService,
  ) {}

  async categories(user: RequestUser, careHomeId: string): Promise<OvertimeCategoryView[]> {
    await this.homes.require(user, 'timesheet:view', careHomeId);
    const rows = await this.prisma.overtimeCategory.findMany({ where: scopeToOrganisation(user.organisationId as string, { careHomeId }), orderBy: { name: 'asc' } });
    return rows.map((row) => ({ id: row.id, name: row.name, multiplier: row.multiplier, isActive: row.isActive }));
  }

  async saveCategory(user: RequestUser, careHomeId: string, dto: OvertimeCategoryDto, id?: string): Promise<OvertimeCategoryView[]> {
    await this.homes.require(user, 'timesheet:configure', careHomeId);
    const data = { name: dto.name.trim(), multiplier: dto.multiplier, isActive: dto.isActive ?? true };
    if (await this.prisma.overtimeCategory.count({ where: { careHomeId, name: data.name, ...(id ? { id: { not: id } } : {}) } })) throw new ConflictException('This home already has a category with that name.');
    if (id && !(await this.prisma.overtimeCategory.count({ where: scopeToOrganisation(user.organisationId as string, { id, careHomeId }) }))) throw new NotFoundException('Category not found.');
    if (id) await this.prisma.overtimeCategory.update({ where: { id }, data });
    else await this.prisma.overtimeCategory.create({ data: { ...data, careHomeId, organisationId: user.organisationId as string } });
    await this.auditLog.record(user, { action: 'timesheet.overtime.category.saved', entityType: 'CareHome', entityId: careHomeId, careHomeId });
    return this.categories(user, careHomeId);
  }

  async contracts(user: RequestUser, careHomeId: string): Promise<StaffContractView[]> {
    await this.homes.require(user, 'timesheet:configure', careHomeId);
    const staff = await this.eligibility.staff(user.organisationId as string, careHomeId);
    const rows = await this.prisma.staffContract.findMany({ where: { organisationId: user.organisationId as string, userId: { in: staff.map((person) => person.id) } } });
    const byUser = new Map(rows.map((row) => [row.userId, row]));
    return staff.map((person) => ({ userId: person.id, userName: person.name, contractedWeeklyHours: byUser.get(person.id)?.contractedWeeklyHours ?? null, hourlyRate: byUser.get(person.id)?.hourlyRate ?? null }));
  }

  async saveContract(user: RequestUser, careHomeId: string, userId: string, dto: StaffContractDto): Promise<StaffContractView[]> {
    await this.homes.require(user, 'timesheet:configure', careHomeId);
    if (!(await this.eligibility.staff(user.organisationId as string, careHomeId)).some((person) => person.id === userId)) throw new NotFoundException('Person not found.');
    const data = { contractedWeeklyHours: dto.contractedWeeklyHours ?? null, hourlyRate: dto.hourlyRate ?? null };
    await this.prisma.staffContract.upsert({ where: { userId }, create: { ...data, userId, organisationId: user.organisationId as string }, update: data });
    // The figures themselves stay out of the audit trail.
    await this.auditLog.record(user, { action: 'timesheet.contract.saved', entityType: 'User', entityId: userId, careHomeId });
    return this.contracts(user, careHomeId);
  }

  /** Approved timesheets only. Each is marked as exported so it is not paid twice by accident. */
  async export(user: RequestUser, dto: PayrollExportDto): Promise<PayrollExport> {
    await this.homes.require(user, 'timesheet:export', dto.careHomeId);
    const rows = await this.prisma.timesheet.findMany({
      where: { ...scopeToOrganisation(user.organisationId as string, { careHomeId: dto.careHomeId }), status: 'APPROVED', workDate: { gte: new Date(dto.from), lte: new Date(dto.to) }, ...(dto.includeExported ? {} : { exportedAt: null }) },
      orderBy: [{ userId: 'asc' }, { workDate: 'asc' }],
      take: PAYROLL_ROW_CAP,
    });
    if (!rows.length) throw new ConflictException('There are no approved timesheets to export for those dates.');
    const [views, contracts, categories] = await Promise.all([
      this.views.many(rows),
      this.prisma.staffContract.findMany({ where: { organisationId: user.organisationId as string, userId: { in: rows.map((row) => row.userId) } } }),
      this.prisma.overtimeCategory.findMany({ where: { careHomeId: dto.careHomeId } }),
    ]);
    const rates = new Map(contracts.map((row) => [row.userId, row.hourlyRate]));
    const byName = new Map(categories.map((row) => [row.name, row.multiplier]));
    const data: ReportRow[] = views.map((view) => {
      const multiplier = view.overtimeCategory ? byName.get(view.overtimeCategory) ?? 1 : 1;
      return {
        employeeId: view.employeeId ?? '', name: view.userName, date: view.workDate, shift: `${view.shiftStart}-${view.shiftEnd}`, scheduled: asHours(view.scheduledMinutes), actual: asHours(view.actualMinutes),
        payable: asHours(view.payableMinutes), overtime: asHours(view.approvedOvertimeMinutes), category: view.overtimeCategory ?? '', multiplier: view.approvedOvertimeMinutes ? multiplier : null,
        rate: rates.get(view.userId) ?? null, pay: estimatedPay(view.payableMinutes, view.approvedOvertimeMinutes, rates.get(view.userId), multiplier), absent: view.isAbsent ? 'Yes' : 'No', reference: view.id,
      };
    });
    await this.prisma.timesheet.updateMany({ where: { id: { in: rows.map((row) => row.id) } }, data: { exportedAt: new Date() } });
    await this.auditLog.record(user, { action: 'timesheet.payroll.exported', entityType: 'CareHome', entityId: dto.careHomeId, careHomeId: dto.careHomeId, metadata: { timesheets: rows.length, from: dto.from, to: dto.to } });
    return { fileName: `payroll-${dto.from}-to-${dto.to}.csv`, content: toCsv(PAYROLL_COLUMNS, data), timesheets: rows.length };
  }
}

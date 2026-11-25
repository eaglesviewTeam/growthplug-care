import type { Prisma } from '@growthplug-care/db';
import {
  fromPence,
  toPence,
  type BudgetLineView,
  type ContractStatus,
  type ContractView,
  type ItAssetView,
  type LicenceStatus,
  type LicenceView,
} from '@growthplug-care/shared-types';
import { budgetStatus, percentUsed, variancePence } from './budget-variance.helper';
import { assessContract } from './contract-status.helper';
import { assessLicence, seatUtilisation, warrantyState } from './renewal.helper';

type Money = Prisma.Decimal | number | string | null | undefined;
export const pounds = (value: Money): number => fromPence(toPence(value == null ? 0 : value.toString()));
export const poundsOrNull = (value: Money): number | null => (value == null ? null : pounds(value));

export const HOME_NAME = { careHome: { select: { name: true } } } as const;

interface BudgetRow {
  id: string;
  careHomeId: string | null;
  careHome: { name: string } | null;
  financialYear: number;
  month: number | null;
  category: string;
  budgetAmount: Money;
  actualAmount: Money;
  notes: string | null;
}

export function toBudgetView(row: BudgetRow): BudgetLineView {
  const budget = toPence(row.budgetAmount?.toString());
  const actual = toPence(row.actualAmount?.toString());
  return {
    id: row.id,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome?.name ?? null,
    financialYear: row.financialYear,
    month: row.month,
    category: row.category,
    budgetAmount: fromPence(budget),
    actualAmount: fromPence(actual),
    variance: fromPence(variancePence(budget, actual)),
    percentUsed: percentUsed(budget, actual),
    status: budgetStatus(budget, actual),
    notes: row.notes,
  };
}

interface ContractRow {
  id: string;
  reference: string;
  title: string;
  careHomeId: string | null;
  careHome: { name: string } | null;
  supplierId: string | null;
  supplier: { name: string } | null;
  counterparty: string | null;
  startDate: Date;
  endDate: Date | null;
  value: Money;
  renewalDate: Date | null;
  noticeDays: number;
  status: string;
  ownerId: string | null;
  autoRenews: boolean;
  notes: string | null;
}

export function toContractView(row: ContractRow, ownerNames: Map<string, string>, canEdit: boolean, now = new Date()): ContractView {
  const assessment = assessContract(row, now);
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome?.name ?? null,
    supplierId: row.supplierId,
    supplierName: row.supplier?.name ?? null,
    counterparty: row.counterparty,
    startDate: row.startDate.toISOString(),
    endDate: row.endDate?.toISOString() ?? null,
    value: poundsOrNull(row.value),
    renewalDate: row.renewalDate?.toISOString() ?? null,
    noticeDays: row.noticeDays,
    noticeByDate: assessment.noticeByDate?.toISOString() ?? null,
    daysToNoticeBy: assessment.daysToNoticeBy,
    status: assessment.status as ContractStatus,
    milestone: assessment.milestone,
    ownerId: row.ownerId,
    ownerName: row.ownerId ? (ownerNames.get(row.ownerId) ?? null) : null,
    autoRenews: row.autoRenews,
    notes: row.notes,
    canEdit,
  };
}

interface LicenceRow {
  id: string;
  name: string;
  vendor: string | null;
  careHomeId: string | null;
  careHome: { name: string } | null;
  seats: number;
  seatsUsed: number;
  annualCost: Money;
  renewalDate: Date | null;
  status: string;
  ownerId: string | null;
  notes: string | null;
}

export function toLicenceView(row: LicenceRow, ownerNames: Map<string, string>, canEdit: boolean, now = new Date()): LicenceView {
  const assessment = assessLicence(row, now);
  return {
    id: row.id,
    name: row.name,
    vendor: row.vendor,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome?.name ?? null,
    seats: row.seats,
    seatsUsed: row.seatsUsed,
    utilisationPercent: seatUtilisation(row.seatsUsed, row.seats),
    annualCost: poundsOrNull(row.annualCost),
    renewalDate: row.renewalDate?.toISOString() ?? null,
    daysToRenewal: assessment.daysToRenewal,
    renewalState: assessment.renewalState,
    status: row.status as LicenceStatus,
    ownerId: row.ownerId,
    ownerName: row.ownerId ? (ownerNames.get(row.ownerId) ?? null) : null,
    notes: row.notes,
    canEdit,
  };
}

interface AssetRow {
  id: string;
  reference: string;
  name: string;
  careHomeId: string | null;
  careHome: { name: string } | null;
  manufacturer: string | null;
  modelName: string | null;
  serialNumber: string | null;
  status: string;
  warrantyExpiry: Date | null;
  nextServiceDue: Date | null;
}

export function toItAssetView(row: AssetRow, now = new Date()): ItAssetView {
  return {
    id: row.id,
    reference: row.reference,
    name: row.name,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome?.name ?? null,
    manufacturer: row.manufacturer,
    modelName: row.modelName,
    serialNumber: row.serialNumber,
    status: row.status,
    warrantyExpiry: row.warrantyExpiry?.toISOString() ?? null,
    warrantyState: warrantyState(row.warrantyExpiry, now),
    nextServiceDue: row.nextServiceDue?.toISOString() ?? null,
    link: `/assets/detail/?id=${row.id}`,
  };
}

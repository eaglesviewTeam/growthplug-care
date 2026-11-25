import { ASSET_DUE_SOON_DAYS, type AssetCategory, type AssetChildView, type AssetStatus, type AssetSummary, type AssetWorkOrderView } from '@growthplug-care/shared-types';

export const SUMMARY_INCLUDE = { careHome: { select: { name: true } } } as const;

const DAY = 86_400_000;
const iso = (value: Date | null) => value?.toISOString() ?? null;

/** True when the date falls between today and the soon window (or has already passed, when `includePast`). */
export function isWithinDays(date: Date | null, today: Date, days: number, includePast: boolean): boolean {
  if (!date) return false;
  const limit = today.getTime() + days * DAY;
  return date.getTime() <= limit && (includePast || date.getTime() >= today.getTime());
}

export interface AssetRow {
  id: string;
  reference: string;
  careHomeId: string | null;
  careHome: { name: string } | null;
  category: string;
  name: string;
  location: string | null;
  status: string;
  condition: string | null;
  parentAssetId: string | null;
  ownerId: string | null;
  warrantyExpiry: Date | null;
  nextServiceDue: Date | null;
  lastServiceAt: Date | null;
}

export function toAssetSummary(row: AssetRow, ownerNames: Map<string, string>, today: Date): AssetSummary {
  const live = row.status !== 'RETIRED' && row.status !== 'DISPOSED';
  return {
    id: row.id,
    reference: row.reference,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome?.name ?? null,
    category: row.category as AssetCategory,
    name: row.name,
    location: row.location,
    status: row.status as AssetStatus,
    condition: row.condition,
    parentAssetId: row.parentAssetId,
    ownerId: row.ownerId,
    ownerName: row.ownerId ? (ownerNames.get(row.ownerId) ?? null) : null,
    warrantyExpiry: iso(row.warrantyExpiry),
    nextServiceDue: iso(row.nextServiceDue),
    lastServiceAt: iso(row.lastServiceAt),
    serviceDueSoon: live && isWithinDays(row.nextServiceDue, today, ASSET_DUE_SOON_DAYS, true),
    warrantyExpiringSoon: live && isWithinDays(row.warrantyExpiry, today, ASSET_DUE_SOON_DAYS, false),
  };
}

export function toChild(row: { id: string; reference: string; name: string; category: string; status: string }): AssetChildView {
  return { id: row.id, reference: row.reference, name: row.name, category: row.category as AssetCategory, status: row.status as AssetStatus };
}

export function toWorkOrderView(row: {
  id: string;
  reference: string;
  type: string;
  title: string;
  status: string;
  priority: string;
  createdAt: Date;
  completedAt: Date | null;
  cost: { toString(): string } | null;
  labourHours: number | null;
}): AssetWorkOrderView {
  return {
    id: row.id,
    reference: row.reference,
    type: row.type,
    title: row.title,
    status: row.status,
    priority: row.priority as AssetWorkOrderView['priority'],
    createdAt: row.createdAt.toISOString(),
    completedAt: iso(row.completedAt),
    cost: row.cost === null ? null : Number(row.cost.toString()),
    labourHours: row.labourHours,
  };
}

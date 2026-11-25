import type { RiskLevel } from './enums.types';

export const ASSET_CATEGORIES = ['BUILDING', 'FACILITY', 'EQUIPMENT', 'FURNITURE', 'MEDICAL_DEVICE', 'IT_EQUIPMENT', 'OTHER'] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  BUILDING: 'Building',
  FACILITY: 'Facility or room',
  EQUIPMENT: 'Equipment',
  FURNITURE: 'Furniture',
  MEDICAL_DEVICE: 'Medical device',
  IT_EQUIPMENT: 'IT equipment',
  OTHER: 'Other',
};

export const ASSET_STATUSES = ['ACTIVE', 'IN_REPAIR', 'OUT_OF_SERVICE', 'RETIRED', 'DISPOSED'] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  ACTIVE: 'In use',
  IN_REPAIR: 'In repair',
  OUT_OF_SERVICE: 'Out of service',
  RETIRED: 'Retired',
  DISPOSED: 'Disposed of',
};

/** Statuses that take an asset out of day-to-day use for good. */
export const ENDED_ASSET_STATUSES: AssetStatus[] = ['RETIRED', 'DISPOSED'];

export const ASSET_CONDITIONS = ['Excellent', 'Good', 'Fair', 'Poor'] as const;

/** Days ahead that count as "soon" for service dates and warranty expiry. */
export const ASSET_DUE_SOON_DAYS = 30;

export interface AssetSummary {
  id: string;
  reference: string;
  careHomeId: string | null;
  /** Null for organisation-wide assets. */
  careHomeName: string | null;
  category: AssetCategory;
  name: string;
  location: string | null;
  status: AssetStatus;
  condition: string | null;
  parentAssetId: string | null;
  ownerId: string | null;
  ownerName: string | null;
  warrantyExpiry: string | null;
  nextServiceDue: string | null;
  lastServiceAt: string | null;
  serviceDueSoon: boolean;
  warrantyExpiringSoon: boolean;
}

export interface AssetChildView {
  id: string;
  reference: string;
  name: string;
  category: AssetCategory;
  status: AssetStatus;
}

export interface AssetWorkOrderView {
  id: string;
  reference: string;
  type: string;
  title: string;
  status: string;
  priority: RiskLevel;
  createdAt: string;
  completedAt: string | null;
  cost: number | null;
  labourHours: number | null;
}

export interface AssetCostSummary {
  workOrderCount: number;
  completedCount: number;
  totalCost: number;
  totalLabourHours: number;
}

export interface AssetDetail extends AssetSummary {
  manufacturer: string | null;
  modelName: string | null;
  serialNumber: string | null;
  purchaseDate: string | null;
  purchaseCost: number | null;
  /** Free reference to the supplier; supplier records are managed under Procurement. */
  supplierId: string | null;
  notes: string | null;
  parent: AssetChildView | null;
  children: AssetChildView[];
  /** Newest first. */
  workOrders: AssetWorkOrderView[];
  /** Completed or verified work orders, newest first: the service history. */
  serviceHistory: AssetWorkOrderView[];
  costs: AssetCostSummary;
  permissions: {
    canEdit: boolean;
    canRetire: boolean;
    canReportFault: boolean;
    canAddEvidence: boolean;
  };
}

export interface AssetStats {
  /** Assets still in the register (not retired or disposed of). */
  total: number;
  inRepair: number;
  serviceDueSoon: number;
  warrantyExpiring: number;
}

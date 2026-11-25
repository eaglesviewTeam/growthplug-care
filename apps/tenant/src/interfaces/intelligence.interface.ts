import type { PermissionKey } from '@growthplug-care/shared-types';

export interface IntelligenceTab {
  href: string;
  label: string;
  permission: PermissionKey;
}

export interface RegulatoryFormValues {
  title: string;
  source: string;
  sourceUrl: string;
  summary: string;
  body: string;
  publishedAt: string;
  effectiveDate: string;
}

/** The plan as edited on screen: lists become one item per line. */
export interface PlanEditValues {
  title: string;
  objective: string;
  rootCauses: string;
  risks: string;
  successMeasures: string;
}

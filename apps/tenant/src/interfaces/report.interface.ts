import type { ReportDefinitionView, ReportFilterKey } from '@growthplug-care/shared-types';

/** What the filter bar holds: every filter as text, empty when unset. */
export type ReportFilterValues = Partial<Record<ReportFilterKey, string>>;

export interface ReportCatalogueSection {
  group: string;
  reports: ReportDefinitionView[];
}

export interface ReportFilterOptions {
  regions: Array<{ value: string; label: string }>;
  homes: Array<{ value: string; label: string }>;
  owners: Array<{ value: string; label: string }>;
  categories: string[];
}

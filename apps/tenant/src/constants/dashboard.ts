import type { GroupComparisonRow, GroupSections } from '@growthplug-care/shared-types';
import type { ComparisonSortKey } from '../interfaces/dashboard.interface';

export interface ComparisonColumn {
  key: ComparisonSortKey;
  header: string;
  /** The section the person must be able to see for this column to appear. */
  section: keyof GroupSections | null;
  /** True when a bigger number is worse, so the sort arrow and highlighting read the right way. */
  higherIsWorse: boolean;
  format: (row: GroupComparisonRow) => string;
  /** The page that lists what the number counts. */
  href?: (row: GroupComparisonRow, isRegion: boolean) => string;
}

const percent = (value: number | null) => (value === null ? 'Not available' : `${value}%`);
const count = (value: number | null) => (value === null ? 'Not available' : String(value));
const homeLink = (path: string) => (row: GroupComparisonRow, isRegion: boolean) => (isRegion ? `${path}` : `${path}${path.includes('?') ? '&' : '?'}careHomeId=${row.id}`);

export const COMPARISON_COLUMNS: ComparisonColumn[] = [
  { key: 'complianceScore', header: 'Compliance', section: 'compliance', higherIsWorse: false, format: (row) => percent(row.complianceScore), href: homeLink('/compliance/register/') },
  { key: 'overdueActions', header: 'Overdue actions', section: 'actions', higherIsWorse: true, format: (row) => count(row.overdueActions), href: homeLink('/actions/?overdue=true') },
  { key: 'openIncidents', header: 'Open incidents', section: 'incidents', higherIsWorse: true, format: (row) => count(row.openIncidents), href: homeLink('/incidents/') },
  { key: 'highAndCriticalRisks', header: 'High and critical risks', section: 'risks', higherIsWorse: true, format: (row) => count(row.highAndCriticalRisks), href: homeLink('/risks/') },
  { key: 'openComplaints', header: 'Open complaints', section: 'complaints', higherIsWorse: true, format: (row) => count(row.openComplaints), href: homeLink('/complaints/') },
  { key: 'trainingCompliance', header: 'Training in date', section: 'workforce', higherIsWorse: false, format: (row) => percent(row.trainingCompliance), href: homeLink('/workforce/') },
  { key: 'acknowledgementCompletion', header: 'Policies acknowledged', section: 'policies', higherIsWorse: false, format: (row) => percent(row.acknowledgementCompletion), href: homeLink('/documents/acknowledgements/') },
];

/** Line and bar colours, in fixed order. They are defined as tokens (light and dark) in GroupCharts.module.css. */
export const CHART_COLOUR_COUNT = 4;
/** Secondary encoding so lines never rely on colour alone: one dash pattern per colour slot. */
export const CHART_DASHES = ['', '7 4', '2 4', '10 4 2 4'] as const;
/** The first four regions are drawn; the table alternative always lists them all. */
export const MAXIMUM_TREND_REGIONS = 4;

export const PERIOD_PRESETS = [
  { value: '3', label: 'Last 3 months' },
  { value: '6', label: 'Last 6 months' },
  { value: '12', label: 'Last 12 months' },
] as const;

import type { ReportSummaryItem } from '@growthplug-care/shared-types';
import { KpiCard } from '@growthplug-care/shared-ui';

export function ReportSummaryTiles({ summary }: { summary: ReportSummaryItem[] }) {
  if (!summary.length) return null;
  return (
    <div className="grid kpis" style={{ marginBottom: '1rem' }}>
      {summary.map((item) => <KpiCard key={item.label} label={item.label} value={item.value} />)}
    </div>
  );
}

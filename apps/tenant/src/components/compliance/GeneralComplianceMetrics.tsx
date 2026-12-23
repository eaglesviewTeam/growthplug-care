import Link from 'next/link';
import type { ComplianceMetric } from '../../interfaces/cqc.interface';

/** The general compliance counts, each with what it means. The overall score ring is already in the page header. */
export function GeneralComplianceMetrics({ metrics }: { metrics: ComplianceMetric[] }) {
  return (
    <div className="grid kpis compliance-metrics">
      {metrics.map((metric) => (
        <Link key={metric.key} className="kpi" href={metric.href}>
          <div className="label">{metric.label}</div>
          <div className={'value' + (metric.tone ? ' tone-' + metric.tone : '')}>{metric.value}</div>
          <div className="detail">{metric.purpose}</div>
        </Link>
      ))}
    </div>
  );
}

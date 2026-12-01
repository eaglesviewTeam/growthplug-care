import Link from 'next/link';
import { ScoreRing } from '@growthplug-care/shared-ui';
import type { ComplianceMetric } from '../../interfaces/cqc.interface';

/** The general compliance numbers: one score ring, then each count with what it means. */
export function GeneralComplianceMetrics({ score, applicable, metrics }: { score: number; applicable: number; metrics: ComplianceMetric[] }) {
  return (
    <div className="grid kpis compliance-metrics">
      <div className="kpi score">
        <ScoreRing score={score} label="Overall compliance" />
        <div>
          <div className="label">Overall compliance</div>
          <div className="detail">Share of the {applicable} applicable requirements marked compliant</div>
        </div>
      </div>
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

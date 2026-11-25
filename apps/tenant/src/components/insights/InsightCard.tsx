import Link from 'next/link';
import type { InsightSummary } from '@growthplug-care/shared-types';
import { RISK_LEVEL_TONES, StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { INSIGHT_KIND_LABELS, INSIGHT_STATUS_TONES } from '../../constants/insights';

/** One insight in the list: what, where, how serious, and a way in. The words carry the severity, not only the colour. */
export function InsightCard({ insight }: { insight: InsightSummary }) {
  return (
    <article className="card" aria-label={insight.title}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="row">
          <StatusFrom map={RISK_LEVEL_TONES} value={insight.severity} />
          <span className="muted small-text">{INSIGHT_KIND_LABELS[insight.kind]}</span>
        </div>
        <StatusFrom map={INSIGHT_STATUS_TONES} value={insight.status} />
      </div>
      <h3 style={{ margin: '.6rem 0 .3rem' }}>
        <Link href={`/insights/detail/?id=${insight.id}`}>{insight.title}</Link>
      </h3>
      <p style={{ margin: 0 }}>{insight.summary}</p>
      <p className="muted small-text" style={{ margin: '.6rem 0 0' }}>
        {insight.careHomeName ?? 'Whole group'} · {formatDate(insight.generatedAt)}
      </p>
    </article>
  );
}

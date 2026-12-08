'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { CqcOverview, CqcPerformanceResult } from '@growthplug-care/shared-types';
import { DataTable, MultiSelectField, PageHeader, StatusBadge, StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { CqcPerformanceCard, RatingBadge } from '../../../../components/compliance/CqcPerformanceCard';
import { CQC_DOMAIN_LABELS } from '../../../../constants/cqc';
import { DOMAIN_RESULT_LABELS, REGULATORY_POSITION } from '../../../../constants/cqc-ui';
import { downloadCqcReport } from '../../../../lib/download';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function CqcOverviewPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canStart = usePermission('compliance:create');
  const [overview, setOverview] = useState<CqcOverview | null>(null);
  const [indicative, setIndicative] = useState<CqcPerformanceResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [frameworkFilter, setFrameworkFilter] = useState<string[]>([]);

  useEffect(() => {
    setLoading(true);
    const filters = { careHomeId: careHomeId || undefined };
    Promise.all([services.cqc.overview(filters), services.cqc.performance(filters)])
      .then(([data, performance]) => { setOverview(data); setIndicative(performance); })
      .catch((error) => toast(messageOf(error), 'error'))
      .finally(() => setLoading(false));
  }, [careHomeId]);

  async function report() {
    setBusy(true);
    try { await downloadCqcReport(careHomeId || undefined); } catch (error) { toast(messageOf(error), 'error'); } finally { setBusy(false); }
  }

  const approved = overview?.latestApproved ?? null;
  const frameworkRows = useMemo(() => (overview?.frameworkPerformance ?? []).filter((row) => !frameworkFilter.length || frameworkFilter.includes(row.frameworkId)), [overview, frameworkFilter]);
  const actions = overview?.improvementActions;
  const registerLink = (query: string) => `/compliance/register/?${query}${careHomeId ? '&careHomeId=' + careHomeId : ''}`;

  return (
    <>
      <PageHeader
        title="CQC overview"
        subtitle="Approved inspection results, how each key question was rated, and the work still to do. Ratings are indicative, not a CQC judgement."
        actions={
          <>
            <button type="button" className="btn" onClick={report} disabled={busy}>{busy ? 'Preparing…' : 'Generate CQC report'}</button>
            {canStart ? <Link href="/compliance/cqc/assessments/?start=1" className="btn primary">＋ Start a mock inspection</Link> : null}
          </>
        }
      />
      <div className="stack">
        <section className="card" aria-labelledby="approved-title">
          <div className="row between">
            <h2 id="approved-title" style={{ margin: 0, fontSize: '1.05rem' }}>Latest approved inspection</h2>
            <StatusBadge tone="n">Indicative</StatusBadge>
          </div>
          {loading ? <div className="skeleton" style={{ height: 120, marginTop: '1rem' }} /> : approved ? (
            <>
              <div className="cqc-overall">
                <div className="muted small-text"><Link href={`/compliance/cqc/assessments/detail/?id=${approved.id}`}>{approved.name}</Link> · {approved.careHomeName} · approved {formatDate(approved.decidedAt)} · rating rules v{approved.methodologyVersion}</div>
                <div className="cqc-overall-value">{approved.overall.rating ? <RatingBadge rating={approved.overall.rating} /> : <StatusBadge tone="n">{approved.overall.status === 'INSUFFICIENT_EVIDENCE' ? 'Insufficient evidence' : 'Not rated'}</StatusBadge>}</div>
                <div className="muted small-text">{approved.overall.explanation.join(' ')}</div>
              </div>
              <dl className="cqc-ratings">
                {approved.domains.map((entry) => (
                  <div key={entry.domain}>
                    <dt>{CQC_DOMAIN_LABELS[entry.domain]}</dt>
                    <dd>{entry.rating ? <RatingBadge rating={entry.rating} /> : <StatusBadge tone="n">{DOMAIN_RESULT_LABELS[entry.status]}</StatusBadge>}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : <p className="muted">No inspection has been approved yet. Start a mock inspection to get an approved rating.</p>}
          {overview?.latestOfficial ? <p className="small-text" style={{ marginBottom: 0 }}><span className="muted">Last official inspection: </span>{overview.latestOfficial.careHomeName}, {formatDate(overview.latestOfficial.inspectedAt)} <RatingBadge rating={overview.latestOfficial.overallRating} /> <Link href="/compliance/cqc/assessments/?group=EXTERNAL">See outcomes</Link></p> : null}
        </section>

        <div className="grid kpis">
          <Link className="kpi" href="/compliance/cqc/assessments/"><div className="label">Inspections</div><div className="value">{overview?.assessments.total ?? '—'}</div><div className="detail">{overview ? `${overview.assessments.byStatus.APPROVED} completed · ${overview.assessments.byStatus.PENDING_REVIEW + overview.assessments.byStatus.PENDING_APPROVAL} waiting · ${overview.assessments.byStatus.IN_PROGRESS} in progress` : ''}</div></Link>
          <div className="kpi"><div className="label">Inspection completion</div><div className="value">{overview?.assessments.completionPercent == null ? '—' : `${overview.assessments.completionPercent}%`}</div><div className="detail">Items answered in unfinished inspections</div></div>
          <div className="kpi"><div className="label">Last assessment</div><div className="value" style={{ fontSize: '1.2rem' }}>{overview?.lastAssessmentAt ? formatDate(overview.lastAssessmentAt) : '—'}</div><div className="detail">Most recent approval</div></div>
          <Link className="kpi" href="/actions/inspection/"><div className="label">Open inspection actions</div><div className={'value' + (actions?.overdue ? ' tone-r' : '')}>{actions?.open ?? '—'}</div><div className="detail">{actions ? `${actions.overdue} overdue · ${actions.serious} high priority or above` : ''}</div></Link>
          <Link className="kpi" href="/compliance/cqc/evidence/?evidenceStatus=EXPIRED"><div className="label">Overdue evidence</div><div className={'value' + (overview?.overdue.evidence ? ' tone-r' : '')}>{overview?.overdue.evidence ?? '—'}</div><div className="detail">Past its review date</div></Link>
          <Link className="kpi" href={registerLink('overdue=true')}><div className="label">Overdue reviews</div><div className={'value' + (overview?.overdue.reviews ? ' tone-r' : '')}>{overview?.overdue.reviews ?? '—'}</div><div className="detail">CQC-mapped requirements</div></Link>
        </div>

        <section className="card flush" aria-labelledby="perf-title">
          <div className="row between" style={{ padding: '1rem 1.1rem 0', alignItems: 'flex-end' }}>
            <div><h2 id="perf-title" style={{ margin: 0, fontSize: '1.05rem' }}>Performance by framework</h2><p className="muted small-text" style={{ margin: '.2rem 0 0' }}>How the items of each framework were rated in each home's latest approved inspection. Frameworks are kept apart.</p></div>
            <div style={{ minWidth: 240 }}><MultiSelectField label="Frameworks" options={(overview?.frameworkPerformance ?? []).map((row) => ({ value: row.frameworkId, label: row.frameworkName }))} value={frameworkFilter} onChange={setFrameworkFilter} placeholder="All frameworks" /></div>
          </div>
          <DataTable
            loading={loading}
            rows={frameworkRows}
            rowKey={(row) => row.frameworkId}
            emptyTitle="Nothing to show yet"
            columns={[
              { key: 'framework', header: 'Framework', render: (row) => <><strong>{row.frameworkName}</strong><div className="cell-sub">{row.itemsInFramework} {row.itemLabel.toLowerCase()}{row.itemsInFramework === 1 ? '' : 's'}</div></> },
              { key: 'o', header: 'Outstanding', render: (row) => row.OUTSTANDING },
              { key: 'g', header: 'Good', render: (row) => row.GOOD },
              { key: 'ri', header: 'Requires improvement', render: (row) => row.REQUIRES_IMPROVEMENT },
              { key: 'i', header: 'Inadequate', render: (row) => row.INADEQUATE },
              { key: 'n', header: 'Not rated', render: (row) => row.notRated },
            ]}
          />
        </section>

        <section className="card flush" aria-labelledby="reg-title">
          <div style={{ padding: '1rem 1.1rem 0' }}><h2 id="reg-title" style={{ margin: 0, fontSize: '1.05rem' }}>Regulatory compliance position</h2><p className="muted small-text" style={{ margin: '.2rem 0 0' }}>Every regulation, including any you added, from the requirements written against it.</p></div>
          <DataTable
            loading={loading}
            rows={overview?.regulatory ?? []}
            rowKey={(row) => row.id}
            emptyTitle="No regulations yet"
            columns={[
              { key: 'ref', header: 'Regulation', render: (row) => <Link href={`/compliance/cqc/regulations/detail/?id=${row.id}`}><strong>{row.reference}</strong> {row.title}</Link> },
              { key: 'req', header: 'Requirements', render: (row) => row.requirements },
              { key: 'c', header: 'Compliant', render: (row) => row.compliant },
              { key: 'p', header: 'Partly', render: (row) => row.partlyCompliant },
              { key: 'n', header: 'Not compliant', render: (row) => row.nonCompliant },
              { key: 'pos', header: 'Position', render: (row) => <StatusFrom map={REGULATORY_POSITION} value={row.position} /> },
            ]}
          />
        </section>

        <CqcPerformanceCard performance={indicative} loading={loading} title="Indication from the compliance register" note="Worked out from requirements mapped to CQC domains. It is separate from approved inspections and from the general compliance percentage." />
      </div>
    </>
  );
}

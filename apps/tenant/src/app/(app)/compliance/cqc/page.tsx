'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CqcOverview, CqcPerformanceResult } from '@growthplug-care/shared-types';
import { DataTable, PageHeader, StatusBadge, StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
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
  const actions = overview?.improvementActions;
  const registerLink = (query: string) => `/compliance/?${query}${careHomeId ? '&careHomeId=' + careHomeId : ''}`;

  return (
    <>
      <PageHeader
        title="CQC Overview"
        subtitle="Approved assessment results, how each domain was rated, and the work still to do. Ratings are indicative, not a CQC judgement."
        actions={
          <>
            <button type="button" className="btn" onClick={report} disabled={busy}>{busy ? 'Preparing…' : 'Generate CQC report'}</button>
            {canStart ? <Link href="/compliance/cqc/assessments/?start=1" className="btn primary">＋ Start assessment</Link> : null}
          </>
        }
      />
      <div className="stack">
        <section className="card" aria-labelledby="approved-title">
          <div className="row between">
            <h2 id="approved-title" style={{ margin: 0, fontSize: '1.05rem' }}>Approved assessment</h2>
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
          ) : <p className="muted">No assessment has been approved yet. Start one to get an approved rating.</p>}
        </section>

        <div className="grid kpis">
          <div className="kpi"><div className="label">Assessments</div><div className="value">{overview?.assessments.total ?? '—'}</div><div className="detail">{overview ? `${overview.assessments.byStatus.APPROVED} completed · ${overview.assessments.byStatus.PENDING_REVIEW} pending review · ${overview.assessments.byStatus.IN_PROGRESS} in progress` : ''}</div></div>
          <div className="kpi"><div className="label">Assessment completion</div><div className="value">{overview?.assessments.completionPercent == null ? '—' : `${overview.assessments.completionPercent}%`}</div><div className="detail">Items answered in unfinished assessments</div></div>
          <div className="kpi"><div className="label">Last assessment</div><div className="value" style={{ fontSize: '1.2rem' }}>{overview?.lastAssessmentAt ? formatDate(overview.lastAssessmentAt) : '—'}</div><div className="detail">Most recent approval</div></div>
          <Link className="kpi" href="/compliance/cqc/actions/"><div className="label">Outstanding improvement actions</div><div className={'value' + (actions?.overdue ? ' tone-r' : '')}>{actions?.open ?? '—'}</div><div className="detail">{actions ? `${actions.overdue} overdue · ${actions.serious} high priority or above` : ''}</div></Link>
          <Link className="kpi" href="/compliance/cqc/evidence/?evidenceStatus=EXPIRED"><div className="label">Overdue evidence</div><div className={'value' + (overview?.overdue.evidence ? ' tone-r' : '')}>{overview?.overdue.evidence ?? '—'}</div><div className="detail">Past its review date</div></Link>
          <Link className="kpi" href={registerLink('overdue=true')}><div className="label">Overdue reviews</div><div className={'value' + (overview?.overdue.reviews ? ' tone-r' : '')}>{overview?.overdue.reviews ?? '—'}</div><div className="detail">CQC-mapped requirements</div></Link>
        </div>

        <section className="card flush" aria-labelledby="perf-title">
          <div style={{ padding: '1rem 1.1rem 0' }}><h2 id="perf-title" style={{ margin: 0, fontSize: '1.05rem' }}>Quality Statement and KLOE performance</h2><p className="muted small-text" style={{ margin: '.2rem 0 0' }}>How the items in each home's latest approved assessment were rated.</p></div>
          <DataTable
            loading={loading}
            rows={overview?.itemPerformance ?? []}
            rowKey={(row) => row.kind}
            emptyTitle="Nothing to show yet"
            columns={[
              { key: 'kind', header: 'Framework', render: (row) => <strong>{row.kind === 'STATEMENT' ? 'Quality Statements' : 'KLOEs'}</strong> },
              { key: 'o', header: 'Outstanding', render: (row) => row.OUTSTANDING },
              { key: 'g', header: 'Good', render: (row) => row.GOOD },
              { key: 'ri', header: 'Requires improvement', render: (row) => row.REQUIRES_IMPROVEMENT },
              { key: 'i', header: 'Inadequate', render: (row) => row.INADEQUATE },
              { key: 'e', header: 'Insufficient evidence', render: (row) => row.insufficientEvidence },
            ]}
          />
        </section>

        <section className="card flush" aria-labelledby="reg-title">
          <div style={{ padding: '1rem 1.1rem 0' }}><h2 id="reg-title" style={{ margin: 0, fontSize: '1.05rem' }}>Regulatory compliance position</h2><p className="muted small-text" style={{ margin: '.2rem 0 0' }}>From the requirements written against each regulation.</p></div>
          <DataTable
            loading={loading}
            rows={(overview?.regulatory ?? []).filter((entry) => entry.requirements > 0)}
            rowKey={(row) => row.id}
            emptyTitle="No requirement is linked to a regulation yet"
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

        <CqcPerformanceCard performance={indicative} loading={loading} title="Indication from the compliance register" note="Worked out from requirements mapped to CQC domains. It is separate from approved assessments and from the general compliance percentage." />
      </div>
    </>
  );
}

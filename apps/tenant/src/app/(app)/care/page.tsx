'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { CareOversight, CareOversightItem, CareResidentRef, OversightKind } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { CareBanner } from '../../../components/care/CareBanner';
import { RecordAssessmentPanel } from '../../../components/care/RecordAssessmentPanel';
import { RecordObservationsPanel } from '../../../components/care/RecordObservationsPanel';
import { ResidentPicker } from '../../../components/care/ResidentPicker';
import { OVERSIGHT_TILES, RISK_LEVEL_TONES } from '../../../constants/care';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { messageOf } from '../../../lib/validation';
import { useCareHomeStore } from '../../../store/care-home.store';

type Recording = { mode: 'observation' | 'assessment'; resident: CareResidentRef } | null;

function CareView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('clinical:view');
  const canRecord = usePermission('clinical:create');
  const [overview, setOverview] = useState<CareOversight | null>(null);
  const [problem, setProblem] = useState('');
  const [kind, setKind] = useState<OversightKind>((params.get('kind') as OversightKind) ?? 'REVIEWS_OVERDUE');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', careHomeId: careHomeContext });
  const [recording, setRecording] = useState<Recording>(null);
  const [view, setView] = useState<'attention' | 'homes' | 'record'>('attention');
  const list = usePaginatedList<CareOversightItem>((query) => services.care.oversightItems({ ...query, kind }), { ...filters, kind });

  useEffect(() => {
    if (!canView) return;
    services.care.oversight(filters['careHomeId'] || undefined).then(setOverview).catch((error) => setProblem(messageOf(error)));
  }, [canView, filters]);

  return (
    <>
      <PageHeader
        title="Care & clinical"
        subtitle="Who needs a clinical lead's attention today, and a quick way to record care."
        actions={canView ? <Link className="btn" href="/care/plans/">All care plans</Link> : undefined}
      />
      <CareBanner />
      {problem ? <div className="alert r" role="alert">{problem}</div> : null}

      {canView ? (
        <>
          <div className="grid kpis compact" role="list" aria-label="What needs attention">
            {OVERSIGHT_TILES.map((tile) => {
              const value = overview ? (overview.totals as unknown as Record<string, number>)[tile.countKey] : 0;
              return (
                <div key={tile.kind} role="listitem">
                  <KpiCard label={tile.label} value={overview ? value : '…'} tone={value ? tile.tone : 'g'} detail={kind === tile.kind ? 'Showing below' : 'Show the list'} onClick={() => { setKind(tile.kind); setView('attention'); }} />
                </div>
              );
            })}
          </div>

          <div className="seg" role="group" aria-label="Show">
            <button type="button" className={view === 'attention' ? 'on' : undefined} onClick={() => setView('attention')}>Needs attention</button>
            {overview && overview.homes.length > 1 ? <button type="button" className={view === 'homes' ? 'on' : undefined} onClick={() => setView('homes')}>By care home</button> : null}
            {canRecord ? <button type="button" className={view === 'record' ? 'on' : undefined} onClick={() => setView('record')}>Record care</button> : null}
          </div>
          {view === 'attention' ? <div className="card flush">
            <div style={{ padding: '1rem 1rem 0' }}><h3 style={{ margin: 0 }}>{OVERSIGHT_TILES.find((tile) => tile.kind === kind)?.label}</h3></div>
            <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by name or reference…" />
            <p className="muted small-text" style={{ margin: '0 1rem' }}><strong>Level</strong> is the risk level from the latest assessment, set when an assessment is recorded. <strong>Date</strong> is when the review or assessment is due, set on the care plan or by the assessment's review schedule.</p>
            {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
            <DataTable
              loading={list.loading}
              rows={list.rows}
              rowKey={(row) => `${row.residentId}-${row.detail}`}
              onRowClick={(row) => router.push(row.link)}
              emptyTitle="Nothing needs attention here"
              emptyHint="That is good news. The list is worked out from the records each time you open it."
              columns={[
                { key: 'resident', header: 'Resident', render: (row) => <><div className="cell-title">{row.residentName}</div><div className="cell-sub">{row.residentReference} · {row.careHomeName}{row.roomName ? ` · ${row.roomName}` : ''}</div></> },
                { key: 'detail', header: 'What needs attention', render: (row) => <>{row.detail}{row.reference ? <div className="cell-sub">{row.reference}</div> : null}</> },
                { key: 'level', header: 'Level', render: (row) => (row.riskLevel ? <StatusFrom map={RISK_LEVEL_TONES} value={row.riskLevel} /> : <span className="muted">Not assessed</span>) },
                { key: 'date', header: 'Date', render: (row) => (row.dueDate ? formatDate(row.dueDate) : <span className="muted">&ndash;</span>) },
              ]}
            />
            <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
          </div> : null}

          {view === 'homes' && overview && overview.homes.length > 1 ? (
            <div className="card flush">
              <div style={{ padding: '1rem 1rem 0' }}><h3 style={{ margin: 0 }}>By care home</h3><div className="cell-sub">Use the care home selector at the top to look at one home.</div></div>
              <DataTable
                loading={false}
                rows={overview.homes}
                rowKey={(row) => row.careHomeId}
                columns={[
                  { key: 'home', header: 'Care home', render: (row) => <><div className="cell-title">{row.careHomeName}</div><div className="cell-sub">{row.residentCount} residents</div></> },
                  { key: 'reviews', header: 'Reviews overdue', render: (row) => row.counts.reviewsOverdue },
                  { key: 'assessments', header: 'Assessments overdue', render: (row) => row.counts.assessmentsOverdue },
                  { key: 'flagged', header: 'Flagged', render: (row) => row.counts.flaggedObservations },
                  { key: 'noPlan', header: 'No plan', render: (row) => row.counts.residentsWithoutPlan },
                  { key: 'approve', header: 'To approve', render: (row) => row.counts.plansAwaitingApproval },
                ]}
              />
            </div>
          ) : null}
        </>
      ) : null}

      {canRecord && (view === 'record' || !canView) ? (
        <div>
          <ResidentPicker onObservation={(resident) => setRecording({ mode: 'observation', resident })} onAssessment={(resident) => setRecording({ mode: 'assessment', resident })} />
        </div>
      ) : !canView && !canRecord ? (
        <div className="card empty"><strong>You do not have access to care records.</strong></div>
      ) : null}

      {recording?.mode === 'observation' ? <RecordObservationsPanel resident={recording.resident} onClose={() => setRecording(null)} onSaved={() => list.reload()} /> : null}
      {recording?.mode === 'assessment' ? <RecordAssessmentPanel resident={recording.resident} onClose={() => setRecording(null)} onSaved={() => list.reload()} /> : null}
    </>
  );
}

export default function CarePage() {
  return (
    <Suspense fallback={null}>
      <CareView />
    </Suspense>
  );
}

'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import type { IpcAuditView, IpcTrendSeries } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusBadge, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { HousekeepingStatsTiles } from '../../../../components/housekeeping/HousekeepingStatsTiles';
import { HousekeepingTabs } from '../../../../components/housekeeping/HousekeepingTabs';
import { IpcAuditPanel } from '../../../../components/housekeeping/IpcAuditPanel';
import { IpcTrendTable } from '../../../../components/housekeeping/IpcTrendTable';
import { IPC_SCORE_LOW } from '../../../../constants/housekeeping';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

function AuditsView() {
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canRecord = usePermission('housekeeping:create');
  const [recording, setRecording] = useState(false);
  const [view, setView] = useState<'trend' | 'audits'>('trend');
  const [values, setValues] = useState<Record<string, string>>({ search: '' });
  const [overdue, setOverdue] = useState(params.get('overdue') ?? '');
  const [trends, setTrends] = useState<IpcTrendSeries[] | null>(null);
  const filters = useMemo(() => ({ ...values, careHomeId: careHomeContext, ...(overdue ? { overdue } : {}) }), [values, careHomeContext, overdue]);
  const list = usePaginatedList<IpcAuditView>((query) => services.housekeeping.ipcAudits(query), filters);

  useEffect(() => {
    services.housekeeping.ipcAuditTrends({ months: 6, ...(careHomeContext ? { careHomeId: careHomeContext } : {}) }).then(setTrends).catch(() => setTrends([]));
  }, [careHomeContext, list.totalItems]);

  return (
    <>
      <PageHeader
        title="Infection control audits"
        subtitle="Hand hygiene, PPE and environment scores, and how each home is trending."
        actions={canRecord ? <button type="button" className="btn primary" onClick={() => setRecording(true)}>＋ Record an audit</button> : undefined}
      />
      <HousekeepingTabs />
      <HousekeepingStatsTiles />
      <div className="seg" role="group" aria-label="Show">
        <button type="button" className={view === 'trend' ? 'on' : undefined} onClick={() => setView('trend')}>Last six months</button>
        <button type="button" className={view === 'audits' ? 'on' : undefined} onClick={() => setView('audits')}>All audits</button>
      </div>
      {view === 'trend' ? (trends ? <IpcTrendTable series={trends} /> : <div className="skeleton" style={{ height: 160 }} aria-busy="true" />) : null}
      {view === 'audits' ? <div className="card flush">
        <ListToolbar values={values} onChange={setValues} searchPlaceholder="Search by area or findings…">
          {overdue ? <button type="button" className="btn small" onClick={() => setOverdue('')}>Overdue only ✕</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No audits recorded"
          emptyHint={canRecord ? 'Use “Record an audit” after your next infection control walk-round.' : undefined}
          columns={[
            { key: 'audit', header: 'Audit', render: (row) => <><div className="cell-title">{row.area}</div><div className="cell-sub">{row.careHomeName}{row.auditorName ? ` · ${row.auditorName}` : ''}</div></> },
            { key: 'date', header: 'Date', render: (row) => formatDate(row.auditedAt) },
            { key: 'overall', header: 'Overall', render: (row) => (row.overallScore === null ? '–' : <><strong>{row.overallScore}</strong>{row.overallScore < IPC_SCORE_LOW ? <span className="badge a" style={{ marginLeft: '.4rem' }}>Below {IPC_SCORE_LOW}</span> : null}</>) },
            { key: 'parts', header: 'Hand · PPE · Environment', render: (row) => [row.handHygieneScore, row.ppeScore, row.environmentScore].map((score) => score ?? '–').join(' · ') },
            { key: 'next', header: 'Next due', render: (row) => (row.nextDueAt ? <>{formatDate(row.nextDueAt)}{row.isOverdue ? <StatusBadge tone="r">Overdue</StatusBadge> : null}</> : '–') },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div> : null}
      {recording ? <IpcAuditPanel onClose={() => setRecording(false)} onSaved={list.reload} /> : null}
    </>
  );
}

export default function IpcAuditsPage() {
  return (
    <Suspense fallback={null}>
      <AuditsView />
    </Suspense>
  );
}

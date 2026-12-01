'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { WORK_ORDER_TYPE_LABELS, type MaintenanceStats, type WorkOrderReportView, type WorkOrderSummary } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { ReportFaultPanel } from '../../../components/maintenance/ReportFaultPanel';
import { WORK_ORDER_PRIORITY_OPTIONS, WORK_ORDER_PRIORITY_TONES, WORK_ORDER_STATUS_OPTIONS, WORK_ORDER_STATUS_TONES, WORK_ORDER_TYPE_OPTIONS, WORK_ORDER_VIEW_OPTIONS, WORK_ORDER_VIEW_QUERIES } from '../../../constants/maintenance';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

/** For people who can report faults but not read every job: their own reports and how they are getting on. */
function MyReports({ reports }: { reports: WorkOrderReportView[] }) {
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Faults you have reported</h3>
      {!reports.length ? <p className="muted" style={{ margin: 0 }}>You have not reported anything yet.</p> : (
        <ul className="timeline">
          {reports.map((report) => (
            <li key={report.id}>
              <time>{formatDate(report.createdAt)}</time>
              <div>
                <strong>{report.reference}</strong> {report.title}
                <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
                  <StatusFrom map={WORK_ORDER_STATUS_TONES} value={report.status} />
                  <StatusFrom map={WORK_ORDER_PRIORITY_TONES} value={report.priority} />
                  <span className="cell-sub">{report.careHomeName}{report.location ? ` · ${report.location}` : ''}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MaintenanceView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('maintenance:view');
  const canReport = usePermission('maintenance:create');
  const [reporting, setReporting] = useState(false);
  const [stats, setStats] = useState<MaintenanceStats | null>(null);
  const [reports, setReports] = useState<WorkOrderReportView[]>([]);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', type: '', priority: '', view: params.get('view') ?? '', careHomeId: careHomeContext });
  const query = useMemo(() => {
    const { view, ...rest } = filters;
    return { ...rest, ...(WORK_ORDER_VIEW_QUERIES[view] ?? {}) };
  }, [filters]);
  const list = usePaginatedList<WorkOrderSummary>((request) => services.maintenance.list(request), query);

  const loadReports = useCallback(() => {
    if (canReport) services.maintenance.myReports().then(setReports).catch(() => undefined);
  }, [canReport]);

  useEffect(() => {
    if (canView) services.maintenance.stats().then(setStats).catch(() => undefined);
    loadReports();
  }, [canView, loadReports]);

  const showView = (view: string) => setFilters((current) => ({ ...current, view }));

  return (
    <>
      <PageHeader
        title="Maintenance"
        subtitle="Faults, repairs, planned maintenance and inspections, from reported to checked."
        actions={
          <>
            {canView ? <Link href="/maintenance/schedules/" className="btn">Planned maintenance</Link> : null}
            {canReport ? <button type="button" className="btn primary" onClick={() => setReporting(true)}>＋ Report a fault</button> : null}
          </>
        }
      />
      {canView && stats ? (
        <div className="grid kpis" style={{ marginBottom: '1rem' }}>
          <KpiCard label="Open jobs" value={stats.open} detail="not yet completed" onClick={() => showView('open')} />
          <KpiCard label="Overdue" value={stats.overdue} tone={stats.overdue ? 'r' : 'g'} detail="past their due date" onClick={() => showView('overdue')} />
          <KpiCard label="High priority" value={stats.highPriorityOpen} tone={stats.highPriorityOpen ? 'a' : 'g'} detail="high or urgent and still open" onClick={() => showView('urgent')} />
          <KpiCard label="Waiting to be checked" value={stats.awaitingVerification} tone={stats.awaitingVerification ? 'b' : undefined} detail="completed, not yet signed off" onClick={() => showView('verification')} />
          <KpiCard label="Planned maintenance due" value={stats.preventiveDueSoon} tone={stats.preventiveDueSoon ? 'a' : 'g'} detail="in the next 7 days" href="/maintenance/schedules/?view=due" />
        </div>
      ) : null}
      {canView ? (
        <div className="card flush">
          <ListToolbar
            values={filters}
            onChange={setFilters}
            searchPlaceholder="Search by reference, title or place…"
            filters={[
              { key: 'status', label: 'steps', options: WORK_ORDER_STATUS_OPTIONS },
              { key: 'type', label: 'kinds of job', options: WORK_ORDER_TYPE_OPTIONS },
              { key: 'priority', label: 'priorities', options: WORK_ORDER_PRIORITY_OPTIONS },
            ]}
          >
            <Select aria-label="View" value={filters['view']} onChange={(event) => showView(event.target.value)} style={{ width: 'auto' }}>
              {WORK_ORDER_VIEW_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </ListToolbar>
          {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
          <DataTable
            loading={list.loading}
            rows={list.rows}
            rowKey={(row) => row.id}
            onRowClick={(row) => router.push(`/maintenance/detail/?id=${row.id}`)}
            emptyTitle="No jobs to show"
            emptyHint={canReport ? 'Use “Report a fault” when something needs fixing.' : undefined}
            columns={[
              { key: 'job', header: 'Job', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {WORK_ORDER_TYPE_LABELS[row.type]} · {row.careHomeName}{row.location ? ` · ${row.location}` : ''}{row.assetName ? ` · ${row.assetName}` : ''}</div></> },
              { key: 'priority', header: 'Priority', render: (row) => <StatusFrom map={WORK_ORDER_PRIORITY_TONES} value={row.priority} /> },
              { key: 'status', header: 'Step', render: (row) => <StatusFrom map={WORK_ORDER_STATUS_TONES} value={row.status} /> },
              { key: 'assignee', header: 'Assigned to', render: (row) => row.assigneeName ?? <span className="muted">Nobody yet</span> },
              { key: 'due', header: 'Finish by', render: (row) => <>{row.dueDate ? formatDate(row.dueDate) : <span className="muted">No date</span>}{row.isOverdue ? <div className="cell-sub"><strong>Overdue</strong></div> : null}</> },
            ]}
          />
          <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
        </div>
      ) : canReport ? (
        <div className="stack">
          <div className="card empty"><strong>You can report faults but not see every job.</strong><p>Use “Report a fault” and the maintenance team will be told straight away. Your own reports are listed below.</p></div>
          <MyReports reports={reports} />
        </div>
      ) : (
        <div className="card empty"><strong>You do not have access to maintenance.</strong></div>
      )}
      {reporting ? <ReportFaultPanel onClose={() => setReporting(false)} onReported={(created, canOpen) => { if (canOpen) router.push(`/maintenance/detail/?id=${created.id}`); else loadReports(); }} /> : null}
    </>
  );
}

export default function MaintenancePage() {
  return (
    <Suspense fallback={null}>
      <MaintenanceView />
    </Suspense>
  );
}

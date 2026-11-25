'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { IncidentCategoryView, IncidentStats, IncidentSummary } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, ListToolbar, PageHeader, Paginator, RISK_LEVEL_TONES, StatusBadge, StatusFrom, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { ReportIncidentPanel } from '../../../components/incidents/ReportIncidentPanel';
import { INCIDENT_KIND_LABELS, INCIDENT_KIND_OPTIONS, INCIDENT_STATUS_OPTIONS, INCIDENT_STATUS_TONES } from '../../../constants/incidents';
import { RISK_LEVEL_OPTIONS } from '../../../constants/list-filters';
import { services } from '../../../lib/api';
import { useOrganisationPermission, usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

function IncidentsView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('incident:view');
  const canReport = usePermission('incident:create');
  const canConfigure = useOrganisationPermission('incident:configure');
  const [reporting, setReporting] = useState(false);
  const [stats, setStats] = useState<IncidentStats | null>(null);
  const [categories, setCategories] = useState<IncidentCategoryView[]>([]);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: params.get('status') ?? '', severity: params.get('severity') ?? '', kind: '', categoryId: '', mine: params.get('mine') ?? '', open: params.get('open') ?? '', triageLate: params.get('triageLate') ?? '', careHomeId: careHomeContext });
  const list = usePaginatedList<IncidentSummary>((query) => services.incidents.list(query), filters);

  useEffect(() => {
    if (!canView) return;
    services.incidents.stats().then(setStats).catch(() => undefined);
    services.incidents.categories().then(setCategories).catch(() => undefined);
  }, [canView, list.rows]);

  if (!canView) {
    return (
      <>
        <PageHeader title="Incidents & events" subtitle="Report anything that went wrong, nearly went wrong, or could cause harm." actions={canReport ? <button type="button" className="btn primary" onClick={() => setReporting(true)}>＋ Report an incident</button> : null} />
        <div className="card empty"><strong>Report here, and a manager will take it from there.</strong><p>You can report an incident, but the list of reports is only visible to managers.</p></div>
        {reporting ? <ReportIncidentPanel onClose={() => setReporting(false)} onSaved={() => undefined} /> : null}
      </>
    );
  }

  const toggle = (key: string, value: string) => setFilters({ ...filters, [key]: filters[key] === value ? '' : value });

  return (
    <>
      <PageHeader
        title="Incidents & events"
        subtitle="Reports, investigations and what was learned. Serious incidents are passed to senior people automatically."
        actions={<>{canConfigure ? <Link href="/incidents/settings/" className="btn">Settings</Link> : null}{canReport ? <button type="button" className="btn primary" onClick={() => setReporting(true)}>＋ Report an incident</button> : null}</>}
      />
      {stats ? (
        <div className="grid kpis">
          <KpiCard label="Open incidents" value={stats.open} onClick={() => setFilters({ ...filters, open: 'true', status: '', severity: '', triageLate: '' })} />
          <KpiCard label="Waiting for triage" value={stats.awaitingTriage} tone={stats.awaitingTriage ? 'a' : undefined} onClick={() => setFilters({ ...filters, status: 'REPORTED', open: '', severity: '', triageLate: '' })} />
          <KpiCard label="Critical" value={stats.critical} tone={stats.critical ? 'r' : undefined} onClick={() => setFilters({ ...filters, severity: 'CRITICAL', open: 'true', status: '', triageLate: '' })} />
          <KpiCard label="Waiting for review" value={stats.awaitingReview} onClick={() => setFilters({ ...filters, status: 'REVIEW', open: '', severity: '', triageLate: '' })} />
          <KpiCard label="Overdue actions" value={stats.overdueActions} tone={stats.overdueActions ? 'r' : undefined} href="/actions/?overdue=true" />
        </div>
      ) : null}
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search incidents…"
          filters={[
            { key: 'status', label: 'stages', options: INCIDENT_STATUS_OPTIONS },
            { key: 'severity', label: 'severities', options: RISK_LEVEL_OPTIONS },
            { key: 'kind', label: 'kinds', options: INCIDENT_KIND_OPTIONS },
            { key: 'categoryId', label: 'categories', options: categories.map((category) => ({ value: category.id, label: category.name })) },
          ]}
        >
          <button type="button" className={`btn small${filters['mine'] ? ' primary' : ''}`} onClick={() => toggle('mine', 'true')}>Mine</button>
          {filters['open'] === 'true' ? <button type="button" className="btn small" onClick={() => toggle('open', 'true')}>Open only ✕</button> : null}
          {filters['triageLate'] === 'true' ? <button type="button" className="btn small" onClick={() => toggle('triageLate', 'true')}>Not picked up ✕</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/incidents/detail/?id=${row.id}`)}
          emptyTitle="No incidents to show"
          emptyHint={canReport ? 'Report one if something has happened.' : undefined}
          columns={[
            { key: 'title', header: 'Incident', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.careHomeName} · {row.categoryName}</div></> },
            { key: 'kind', header: 'Kind', render: (row) => INCIDENT_KIND_LABELS[row.kind] },
            { key: 'when', header: 'Happened', render: (row) => formatDateTime(row.incidentAt) },
            { key: 'severity', header: 'Severity', render: (row) => <span className="row" style={{ gap: '.4rem' }}><StatusFrom map={RISK_LEVEL_TONES} value={row.severity} />{row.escalatedAt ? <StatusBadge tone="r">Escalated</StatusBadge> : null}</span> },
            { key: 'investigator', header: 'Investigator', render: (row) => row.investigatorName ?? <span className={row.isTriageLate ? 'tone-r' : 'muted'}>{row.isTriageLate ? 'Not picked up' : 'Not assigned'}</span> },
            { key: 'status', header: 'Stage', render: (row) => <StatusFrom map={INCIDENT_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {reporting ? <ReportIncidentPanel onClose={() => setReporting(false)} onSaved={(id) => router.push(`/incidents/detail/?id=${id}`)} /> : null}
    </>
  );
}

export default function IncidentsPage() {
  return (
    <Suspense fallback={null}>
      <IncidentsView />
    </Suspense>
  );
}

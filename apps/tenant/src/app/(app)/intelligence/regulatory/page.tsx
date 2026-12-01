'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { RegulatoryUpdateSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { IntelligenceTabs } from '../../../../components/intelligence/IntelligenceTabs';
import { RegulatoryFormPanel } from '../../../../components/intelligence/RegulatoryFormPanel';
import { RegulatoryImportPanel } from '../../../../components/intelligence/RegulatoryImportPanel';
import { REGULATORY_STATUS_OPTIONS, REGULATORY_TONES, REGULATORY_VIEW_OPTIONS } from '../../../../constants/intelligence';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';

function effectiveLabel(update: RegulatoryUpdateSummary): string {
  if (!update.effectiveDate) return '—';
  const days = update.daysUntilEffective ?? 0;
  const when = days < 0 ? `${-days} day${days === -1 ? '' : 's'} ago` : days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`;
  return `${formatDate(update.effectiveDate)} (${when})`;
}

/** Updates that people have entered or pasted in, with the requirements each may affect. */
export default function RegulatoryUpdatesPage() {
  const router = useRouter();
  const canView = usePermission('insight:view');
  const canCreate = usePermission('insight:create');
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', view: '' });
  const { view, ...rest } = filters;
  const list = usePaginatedList<RegulatoryUpdateSummary>((query) => services.intelligence.regulatory.list(query), { ...rest, ...(view === 'effectiveSoon' ? { effectiveSoon: 'true' } : {}) });

  if (!canView) return <div className="card empty"><strong>You do not have permission to see regulatory updates.</strong></div>;

  return (
    <>
      <PageHeader
        title="Regulatory updates"
        subtitle="Changes in guidance or law that someone has entered here, and the requirements they may affect."
        actions={canCreate ? <><button type="button" className="btn" onClick={() => setImporting(true)}>Import several</button><button type="button" className="btn primary" onClick={() => setAdding(true)}>＋ Add an update</button></> : undefined}
      />
      <IntelligenceTabs />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search titles, sources and summaries…" filters={[{ key: 'status', label: 'statuses', options: REGULATORY_STATUS_OPTIONS }]}>
          <Select aria-label="View" value={filters['view']} onChange={(event) => setFilters({ ...filters, view: event.target.value })} style={{ width: 'auto' }}>
            {REGULATORY_VIEW_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/intelligence/regulatory/detail/?id=${row.id}`)}
          emptyTitle="No regulatory updates yet"
          emptyHint={canCreate ? 'Use “Add an update” or “Import several” to enter some.' : undefined}
          columns={[
            { key: 'update', header: 'Update', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.source}</div></> },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={REGULATORY_TONES} value={row.status} /> },
            { key: 'effective', header: 'Takes effect', render: effectiveLabel },
            { key: 'affected', header: 'Requirements affected', render: (row) => (row.affectedCount ? row.affectedCount : <span className="muted">Not analysed</span>) },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {adding ? <RegulatoryFormPanel onClose={() => setAdding(false)} onSaved={(created) => router.push(`/intelligence/regulatory/detail/?id=${created.id}`)} /> : null}
      {importing ? <RegulatoryImportPanel onClose={() => setImporting(false)} onImported={list.reload} /> : null}
    </>
  );
}

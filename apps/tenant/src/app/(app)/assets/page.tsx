'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import type { AssetStats, AssetSummary } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, toast, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { AssetPanel } from '../../../components/assets/AssetPanel';
import { saveFile } from '../../../components/assets/saveFile';
import { ASSET_CATEGORY_OPTIONS, ASSET_STATUS_OPTIONS, ASSET_STATUS_TONES, ASSET_VIEW_OPTIONS, ASSET_VIEW_QUERIES } from '../../../constants/assets';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { messageOf } from '../../../lib/validation';
import { useCareHomeStore } from '../../../store/care-home.store';

function AssetsView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('asset:create');
  const canExport = usePermission('asset:export');
  const [registering, setRegistering] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [stats, setStats] = useState<AssetStats | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', category: '', status: '', view: params.get('view') ?? '', careHomeId: careHomeContext });
  const query = useMemo(() => {
    const { view, ...rest } = filters;
    return { ...rest, ...(ASSET_VIEW_QUERIES[view] ?? {}) };
  }, [filters]);
  const list = usePaginatedList<AssetSummary>((request) => services.assets.list(request), query);

  useEffect(() => {
    services.assets.stats().then(setStats).catch(() => undefined);
  }, []);

  async function exportCsv() {
    setExporting(true);
    try {
      saveFile(await services.assets.exportCsv(query), `assets-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setExporting(false);
    }
  }

  const showView = (view: string) => setFilters((current) => ({ ...current, view }));

  return (
    <>
      <PageHeader
        title="Assets & premises"
        subtitle="Buildings, facilities and equipment: where they are, what state they are in and when they are next serviced."
        actions={
          <>
            {canExport ? <button type="button" className="btn" onClick={exportCsv} disabled={exporting}>{exporting ? 'Preparing…' : 'Download as spreadsheet'}</button> : null}
            {canCreate ? <button type="button" className="btn primary" onClick={() => setRegistering(true)}>＋ Register an asset</button> : null}
          </>
        }
      />
      {stats ? (
        <div className="grid kpis" style={{ marginBottom: '1rem' }}>
          <KpiCard label="Assets in use" value={stats.total} detail="in the homes you can see" onClick={() => showView('')} />
          <KpiCard label="In repair" value={stats.inRepair} tone={stats.inRepair ? 'a' : 'g'} detail="not available right now" onClick={() => showView('IN_REPAIR')} />
          <KpiCard label="Service due soon" value={stats.serviceDueSoon} tone={stats.serviceDueSoon ? 'a' : 'g'} detail="within 30 days or overdue" onClick={() => showView('serviceDue')} />
          <KpiCard label="Warranty ending" value={stats.warrantyExpiring} tone={stats.warrantyExpiring ? 'a' : 'g'} detail="within 30 days" onClick={() => showView('warranty')} />
        </div>
      ) : null}
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search by name, reference, place or serial number…"
          filters={[
            { key: 'category', label: 'kinds', options: ASSET_CATEGORY_OPTIONS },
            { key: 'status', label: 'states', options: ASSET_STATUS_OPTIONS },
          ]}
        >
          <Select aria-label="View" value={filters['view']} onChange={(event) => showView(event.target.value)} style={{ width: 'auto' }}>
            {ASSET_VIEW_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/assets/detail/?id=${row.id}`)}
          emptyTitle="No assets to show"
          emptyHint={canCreate ? 'Use “Register an asset” to add the first one.' : undefined}
          columns={[
            { key: 'asset', header: 'Asset', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.reference}{row.location ? ` · ${row.location}` : ''}</div></> },
            { key: 'home', header: 'Home', render: (row) => row.careHomeName ?? <span className="muted">Whole organisation</span> },
            { key: 'status', header: 'State', render: (row) => <StatusFrom map={ASSET_STATUS_TONES} value={row.status} /> },
            { key: 'service', header: 'Next service', render: (row) => <>{row.nextServiceDue ? formatDate(row.nextServiceDue) : <span className="muted">Not set</span>}{row.serviceDueSoon ? <div className="cell-sub"><strong>Due soon</strong></div> : null}</> },
            { key: 'warranty', header: 'Warranty', render: (row) => <>{row.warrantyExpiry ? formatDate(row.warrantyExpiry) : <span className="muted">None</span>}{row.warrantyExpiringSoon ? <div className="cell-sub"><strong>Ending soon</strong></div> : null}</> },
            { key: 'owner', header: 'Looked after by', render: (row) => row.ownerName ?? <span className="muted">Nobody set</span> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {registering ? <AssetPanel onClose={() => setRegistering(false)} onSaved={(saved) => router.push(`/assets/detail/?id=${saved.id}`)} /> : null}
    </>
  );
}

export default function AssetsPage() {
  return (
    <Suspense fallback={null}>
      <AssetsView />
    </Suspense>
  );
}

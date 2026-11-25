'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { ItAssetView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, formatDate, humanise, usePaginatedList } from '@growthplug-care/shared-ui';
import { WARRANTY_FILTER_OPTIONS, WARRANTY_TONES } from '../../constants/business';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';

/** IT equipment from the asset register. It is read-only here: assets are managed in Assets and premises. */
export function ItAssetsTab() {
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canOpenAssets = usePermission('asset:view');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', warranty: '', careHomeId: careHomeContext });
  const list = usePaginatedList<ItAssetView>((query) => services.business.itAssets(query), filters);

  return (
    <div className="card flush">
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by name, make or serial number…" filters={[{ key: 'warranty', label: 'warranties', options: WARRANTY_FILTER_OPTIONS }]} />
      <p className="muted small-text" style={{ margin: '.8rem 1.1rem 0' }}>These come from the asset register. Add or change them in Assets and premises.</p>
      {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        emptyTitle="No IT equipment in the asset register"
        columns={[
          { key: 'asset', header: 'Equipment', render: (row) => <><div className="cell-title">{canOpenAssets ? <Link href={row.link}>{row.name}</Link> : row.name}</div><div className="cell-sub">{row.reference} · {[row.manufacturer, row.modelName].filter(Boolean).join(' ') || 'Make not recorded'}</div></> },
          { key: 'home', header: 'Where', render: (row) => row.careHomeName ?? <span className="muted">Whole organisation</span> },
          { key: 'status', header: 'Status', render: (row) => humanise(row.status) },
          { key: 'warranty', header: 'Warranty', render: (row) => <><StatusFrom map={WARRANTY_TONES} value={row.warrantyState} />{row.warrantyExpiry ? <div className="cell-sub">{formatDate(row.warrantyExpiry)}</div> : null}</> },
          { key: 'service', header: 'Next service', render: (row) => (row.nextServiceDue ? formatDate(row.nextServiceDue) : <span className="muted">Not set</span>) },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </div>
  );
}

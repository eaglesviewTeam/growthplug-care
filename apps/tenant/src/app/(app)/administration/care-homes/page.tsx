'use client';

import { useState } from 'react';
import type { CareHomeView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusBadge, humanise, usePaginatedList } from '@growthplug-care/shared-ui';
import { CareHomePanel } from '../../../../components/administration/CareHomePanel';
import { OPERATING_STATUS_OPTIONS } from '../../../../constants/list-filters';
import { services } from '../../../../lib/api';
import { useOrganisationPermission, usePermission } from '../../../../lib/usePermission';

export default function CareHomesPage() {
  const canCreate = useOrganisationPermission('careHome:create');
  const canEdit = usePermission('careHome:edit');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '' });
  const [editing, setEditing] = useState<CareHomeView | 'new' | null>(null);
  const list = usePaginatedList<CareHomeView>((query) => services.careHomes.list(query), filters);

  return (
    <div className="card flush">
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search homes…" filters={[{ key: 'status', label: 'statuses', options: OPERATING_STATUS_OPTIONS }]}>
        {canCreate ? <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ Add care home</button> : null}
      </ListToolbar>
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        onRowClick={canEdit ? setEditing : undefined}
        emptyTitle="No care homes yet"
        emptyHint={canCreate ? 'Add your first home to get started.' : undefined}
        columns={[
          { key: 'name', header: 'Home', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.code} · {row.postcode ?? 'No postcode'}</div></> },
          { key: 'region', header: 'Region', render: (row) => row.region?.name ?? '—' },
          { key: 'manager', header: 'Manager', render: (row) => row.homeManager?.displayName ?? <span className="muted">Not set</span> },
          { key: 'beds', header: 'Beds', render: (row) => `${row.currentOccupancy} / ${row.operationalBeds}` },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge tone={row.operatingStatus === 'OPEN' ? 'g' : row.operatingStatus === 'CLOSED' ? 'n' : 'a'}>{humanise(row.operatingStatus)}</StatusBadge> },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {editing ? <CareHomePanel home={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={list.reload} /> : null}
    </div>
  );
}

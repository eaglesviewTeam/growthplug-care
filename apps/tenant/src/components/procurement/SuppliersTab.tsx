'use client';

import { useState } from 'react';
import type { SupplierView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, usePaginatedList } from '@growthplug-care/shared-ui';
import { SUPPLIER_CATEGORY_OPTIONS, SUPPLIER_STATUS_OPTIONS, SUPPLIER_STATUS_TONES } from '../../constants/procurement';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { SupplierPanel } from './SupplierPanel';

export function SuppliersTab() {
  const canCreate = usePermission('procurement:create');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', category: '' });
  const [open, setOpen] = useState<SupplierView | 'new' | null>(null);
  const list = usePaginatedList<SupplierView>((query) => services.procurement.suppliers(query), filters);

  return (
    <>
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search suppliers…"
          filters={[{ key: 'status', label: 'statuses', options: SUPPLIER_STATUS_OPTIONS }, { key: 'category', label: 'types', options: SUPPLIER_CATEGORY_OPTIONS }]}
        >
          {canCreate ? <button type="button" className="btn primary" onClick={() => setOpen('new')}>＋ Add a supplier</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => setOpen(row)}
          emptyTitle="No suppliers yet"
          emptyHint={canCreate ? 'Add the companies you buy from. Each needs approving before it can be ordered from.' : undefined}
          columns={[
            { key: 'name', header: 'Supplier', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.category ?? 'Type not set'}</div></> },
            { key: 'contact', header: 'Contact', render: (row) => <>{row.contactName ?? <span className="muted">None</span>}<div className="cell-sub">{row.email ?? row.phone ?? ''}</div></> },
            { key: 'terms', header: 'Payment terms', render: (row) => row.paymentTerms ?? <span className="muted">Not set</span> },
            { key: 'rating', header: 'Rating', render: (row) => (row.rating ? `${row.rating} of 5` : <span className="muted">Not rated</span>) },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={SUPPLIER_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {open ? <SupplierPanel supplier={open === 'new' ? undefined : open} onClose={() => setOpen(null)} onSaved={list.reload} /> : null}
    </>
  );
}

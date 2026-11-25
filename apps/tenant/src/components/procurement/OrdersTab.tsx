'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatPounds, type PurchaseOrderSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { DELIVERY_OPTIONS, DELIVERY_STATE_TONES, ORDER_STATUS_OPTIONS, ORDER_STATUS_TONES } from '../../constants/procurement';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';
import { CreateOrderPanel } from './CreateOrderPanel';

export function OrdersTab({ initialDelivery = '' }: { initialDelivery?: string }) {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('procurement:create');
  const [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', delivery: initialDelivery, careHomeId: careHomeContext });
  const list = usePaginatedList<PurchaseOrderSummary>((query) => services.procurement.orders(query), filters);

  return (
    <>
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search by order number…"
          filters={[
            { key: 'status', label: 'statuses', options: ORDER_STATUS_OPTIONS },
            { key: 'delivery', label: 'deliveries', options: DELIVERY_OPTIONS },
          ]}
        >
          {canCreate ? <button type="button" className="btn primary" onClick={() => setCreating(true)}>＋ New order</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/procurement/orders/detail/?id=${row.id}`)}
          emptyTitle="No orders to show"
          emptyHint={canCreate ? 'Order from an approved request with “New order”.' : undefined}
          columns={[
            { key: 'order', header: 'Order', render: (row) => <><div className="cell-title">{row.reference} · {row.supplierName}</div><div className="cell-sub">{row.careHomeName}{row.requestReference ? ` · from ${row.requestReference}` : ''}</div></> },
            { key: 'total', header: 'Total', render: (row) => <strong>{formatPounds(row.total)}</strong> },
            { key: 'expected', header: 'Expected', render: (row) => (row.expectedAt ? formatDate(row.expectedAt) : <span className="muted">Not set</span>) },
            { key: 'delivery', header: 'Delivery', render: (row) => (row.status === 'DRAFT' || row.deliveryState === 'DONE' ? <span className="muted">{row.receivedPercent}% in</span> : <><StatusFrom map={DELIVERY_STATE_TONES} value={row.deliveryState} /><div className="cell-sub">{row.receivedPercent}% in</div></>) },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={ORDER_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {creating ? <CreateOrderPanel onClose={() => setCreating(false)} onCreated={(order) => router.push(`/procurement/orders/detail/?id=${order.id}`)} /> : null}
    </>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { APPROVER_TIER_LABELS, formatPounds, type PurchaseRequestSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { BUDGET_CATEGORY_OPTIONS, REQUEST_STATUS_OPTIONS, REQUEST_STATUS_TONES } from '../../constants/procurement';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';
import { RequestPanel } from './RequestPanel';

/** Purchase requests, or just the ones waiting for this person to approve. */
export function RequestsTab({ queue }: { queue: boolean }) {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('procurement:create');
  const [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', budgetCategory: '', mine: '', careHomeId: careHomeContext, ...(queue ? { approvals: 'true' } : {}) });
  const list = usePaginatedList<PurchaseRequestSummary>((query) => services.procurement.requests(query), filters);

  return (
    <>
      {queue ? <p className="muted">Requests waiting for you to approve. Ones above your approval limit are not shown here.</p> : null}
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search by reference or title…"
          filters={[
            ...(queue ? [] : [{ key: 'status', label: 'statuses', options: REQUEST_STATUS_OPTIONS }]),
            { key: 'budgetCategory', label: 'headings', options: BUDGET_CATEGORY_OPTIONS },
          ]}
        >
          {queue ? null : (
            <Select aria-label="Whose requests" value={filters['mine']} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} style={{ width: 'auto' }}>
              <option value="">All I can see</option>
              <option value="true">Only mine</option>
            </Select>
          )}
          {canCreate && !queue ? <button type="button" className="btn primary" onClick={() => setCreating(true)}>＋ New request</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/procurement/detail/?id=${row.id}`)}
          emptyTitle={queue ? 'Nothing is waiting for your approval' : 'No requests to show'}
          emptyHint={!queue && canCreate ? 'Use “New request” to ask for something.' : undefined}
          columns={[
            { key: 'request', header: 'Request', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.careHomeName}{row.budgetCategory ? ` · ${row.budgetCategory}` : ''}</div></> },
            { key: 'by', header: 'Raised by', render: (row) => <>{row.requestedByName}<div className="cell-sub">{formatDate(row.submittedAt ?? row.createdAt)}</div></> },
            { key: 'total', header: 'Total', render: (row) => <strong>{formatPounds(row.totalEstimate)}</strong> },
            queue
              ? { key: 'needs', header: 'Needs', render: (row) => APPROVER_TIER_LABELS[row.requiredApprover] }
              : { key: 'status', header: 'Status', render: (row) => <StatusFrom map={REQUEST_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {creating ? <RequestPanel onClose={() => setCreating(false)} onSaved={(saved) => router.push(`/procurement/detail/?id=${saved.id}`)} /> : null}
    </>
  );
}

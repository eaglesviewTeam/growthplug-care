'use client';

import { useState } from 'react';
import type { AuditLogView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, formatDateTime, humanise, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../../../lib/api';

export default function AuditLogPage() {
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', startDate: '', endDate: '' });
  const list = usePaginatedList<AuditLogView>((query) => services.auditLogs.list(query), filters);
  return (
    <div className="card flush">
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by person or action…">
        <input type="date" aria-label="From" value={filters['startDate']} onChange={(event) => setFilters({ ...filters, startDate: event.target.value })} style={{ width: 'auto' }} />
        <input type="date" aria-label="To" value={filters['endDate']} onChange={(event) => setFilters({ ...filters, endDate: event.target.value })} style={{ width: 'auto' }} />
      </ListToolbar>
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        emptyTitle="No activity found"
        columns={[
          { key: 'when', header: 'When', render: (row) => formatDateTime(row.createdAt) },
          { key: 'who', header: 'Who', render: (row) => row.actorName ?? 'System' },
          { key: 'what', header: 'What happened', render: (row) => humanise(row.action.replace(/[.-]/g, ' ')) },
          { key: 'record', header: 'Record', render: (row) => row.entityType },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </div>
  );
}

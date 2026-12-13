'use client';

import { useState } from 'react';
import type { PlatformAuditEntry } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../../lib/api';

export default function AuditPage() {
  const [filters, setFilters] = useState<Record<string, string>>({ search: '' });
  const list = usePaginatedList<PlatformAuditEntry>((query) => services.platform.auditLogs(query), filters);
  return (
    <>
      <PageHeader title="Audit log" subtitle="Who did what across the platform, newest first." />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by action, person or record…" />
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="Nothing recorded yet"
          columns={[
            { key: 'when', header: 'When', render: (row) => formatDateTime(row.createdAt) },
            { key: 'who', header: 'Who', render: (row) => row.actorName ?? 'System' },
            { key: 'action', header: 'Action', render: (row) => row.action },
            { key: 'record', header: 'Record', render: (row) => row.entityType },
            { key: 'organisation', header: 'Organisation', render: (row) => row.organisationName ?? '—' },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}

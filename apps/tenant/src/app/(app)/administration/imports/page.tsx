'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ImportBatchSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { NewImportPanel } from '../../../../components/imports/NewImportPanel';
import { IMPORT_STATUS_LABELS, IMPORT_STATUS_OPTIONS } from '../../../../constants/imports';
import { services } from '../../../../lib/api';
import { useOrganisationPermission } from '../../../../lib/usePermission';

export default function ImportsPage() {
  const router = useRouter();
  const canCreate = useOrganisationPermission('dataImport:create');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '' });
  const [starting, setStarting] = useState(false);
  const list = usePaginatedList<ImportBatchSummary>((query) => services.imports.list(query), filters);

  return (
    <div className="card flush">
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by file name…" filters={[{ key: 'status', label: 'statuses', options: IMPORT_STATUS_OPTIONS }]}>
        {canCreate ? <button type="button" className="btn primary" onClick={() => setStarting(true)}>＋ Start an import</button> : null}
      </ListToolbar>
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(`/administration/imports/detail/?id=${row.id}`)}
        emptyTitle="No imports yet"
        emptyHint={canCreate ? 'Bring existing homes, people, registers and records across from a spreadsheet.' : undefined}
        columns={[
          { key: 'file', header: 'File', render: (row) => <><div className="cell-title">{row.entityLabel}</div><div className="cell-sub">{row.fileName}</div></> },
          { key: 'status', header: 'Status', render: (row) => (row.rolledBack ? <span>Undone</span> : <StatusFrom map={IMPORT_STATUS_LABELS} value={row.status} />) },
          { key: 'records', header: 'Records', render: (row) => `${row.importedRows || row.validRows} of ${row.totalRows}` },
          { key: 'by', header: 'Uploaded by', render: (row) => row.uploadedBy?.displayName ?? '—' },
          { key: 'when', header: 'When', render: (row) => formatDateTime(row.createdAt) },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {starting ? <NewImportPanel onClose={() => setStarting(false)} onCreated={(id) => router.push(`/administration/imports/detail/?id=${id}`)} /> : null}
    </div>
  );
}

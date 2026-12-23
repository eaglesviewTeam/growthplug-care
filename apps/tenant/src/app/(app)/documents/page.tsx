'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import type { DocumentSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { NewDocumentPanel } from '../../../components/documents/NewDocumentPanel';
import { CONFIDENTIALITY_SHORT_LABELS, DATE_STATE_TONES, DOCUMENT_KIND_OPTIONS, DOCUMENT_STATUS_OPTIONS, DOCUMENT_STATUS_TONES, DOCUMENT_VIEW_OPTIONS } from '../../../constants/documents';
import { services } from '../../../lib/api';
import { useOrganisationPermission, usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

/** The saved view in the dropdown becomes the query the list sends. */
const VIEW_QUERIES: Record<string, Record<string, string>> = {
  '': {},
  mine: { mine: 'true' },
  pendingApproval: { pendingApproval: 'true' },
  reviewDue: { reviewDue: 'true' },
  expiring: { expiring: 'true' },
};

function LibraryView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('document:create');
  const canConfigure = useOrganisationPermission('document:configure');
  const [adding, setAdding] = useState(false);
  const [categories, setCategories] = useState<Array<{ value: string; label: string }>>([]);
  const [filters, setFilters] = useState<Record<string, string>>({
    search: '',
    status: params.get('status') ?? '',
    kind: '',
    categoryId: '',
    view: params.get('view') ?? '',
    careHomeId: careHomeContext,
  });
  const { view, ...rest } = filters;
  const list = usePaginatedList<DocumentSummary>((query) => services.documents.list(query), { ...rest, ...(VIEW_QUERIES[view ?? ''] ?? {}) });

  useEffect(() => {
    services.documents.categories.list().then((rows) => setCategories(rows.map((row) => ({ value: row.id, label: row.name })))).catch(() => undefined);
  }, []);

  return (
    <>
      <PageHeader
        title="Policies & documents"
        subtitle="Policies, procedures and certificates, with the version everyone should be reading."
        actions={
          <>
            <Link href="/documents/acknowledgements/" className="btn">Policies for me to read</Link>
            <Link href="/documents/quiz-history/" className="btn">My quiz history</Link>
            {canConfigure ? <Link href="/documents/settings/" className="btn">Settings and quiz</Link> : null}
            {canCreate ? <button type="button" className="btn primary" onClick={() => setAdding(true)}>＋ Add a document</button> : null}
          </>
        }
      />
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search titles and what is inside the documents…"
          filters={[
            { key: 'status', label: 'stages', options: DOCUMENT_STATUS_OPTIONS },
            { key: 'kind', label: 'types', options: DOCUMENT_KIND_OPTIONS },
            { key: 'categoryId', label: 'categories', options: categories },
          ]}
        >
          <Select aria-label="View" value={filters['view']} onChange={(event) => setFilters({ ...filters, view: event.target.value })} style={{ width: 'auto' }}>
            {DOCUMENT_VIEW_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/documents/detail/?id=${row.id}`)}
          emptyTitle="No documents to show"
          emptyHint={canCreate ? 'Use “Add a document” to upload the first one.' : undefined}
          columns={[
            { key: 'document', header: 'Document', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.categoryName} · {row.careHomeName ?? 'Whole organisation'}{row.confidentiality !== 'GENERAL' ? ` · ${CONFIDENTIALITY_SHORT_LABELS[row.confidentiality]}` : ''}</div></> },
            { key: 'status', header: 'Stage', render: (row) => <StatusFrom map={DOCUMENT_STATUS_TONES} value={row.status} /> },
            { key: 'version', header: 'Version', render: (row) => row.currentVersionLabel ?? <span className="muted">{row.latestVersionLabel ? `${row.latestVersionLabel} (draft)` : '—'}</span> },
            { key: 'owner', header: 'Owner', render: (row) => row.ownerName },
            { key: 'review', header: 'Next review', render: (row) => <>{row.reviewDate ? formatDate(row.reviewDate) : '—'}{row.reviewState !== 'NONE' ? <div><StatusFrom map={DATE_STATE_TONES} value={row.reviewState} /></div> : null}</> },
            { key: 'expiry', header: 'Expires', render: (row) => <>{row.expiryDate ? formatDate(row.expiryDate) : '—'}{row.expiryState === 'SOON' || row.expiryState === 'PAST' ? <div><StatusFrom map={DATE_STATE_TONES} value={row.expiryState} /></div> : null}</> },
            { key: 'read', header: 'Read by', render: (row) => (row.acknowledgementPercent === null ? <span className="muted">{row.requiresAcknowledgement ? 'Nobody asked' : 'Not needed'}</span> : `${row.acknowledgementPercent}%`) },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {adding ? <NewDocumentPanel onClose={() => setAdding(false)} onCreated={(created) => router.push(`/documents/detail/?id=${created.id}`)} /> : null}
    </>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={null}>
      <LibraryView />
    </Suspense>
  );
}

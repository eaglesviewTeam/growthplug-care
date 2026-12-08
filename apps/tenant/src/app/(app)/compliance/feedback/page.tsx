'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ComplimentSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, Select, StatusBadge, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { RecordFeedbackPanel } from '../../../../components/feedback/RecordFeedbackPanel';
import { COMPLIMENT_NATURE_OPTIONS } from '../../../../constants/feedback';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** Compliments: the good news, so it can be shared with the team and the staff it names. */
export default function ComplimentsPage() {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canRecord = usePermission('complaint:create');
  const [recording, setRecording] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', nature: '', unacknowledged: '', careHomeId: careHomeContext });
  const list = usePaginatedList<ComplimentSummary>((query) => services.compliments.list(query), filters);

  return (
    <>
      <PageHeader
        title="Compliments"
        subtitle="Thanks and praise from residents, families, visitors and professionals. Staff named in a compliment are told about it."
        actions={canRecord ? <button type="button" className="btn primary" onClick={() => setRecording(true)}>＋ Record feedback</button> : undefined}
      />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search compliments…" filters={[{ key: 'nature', label: 'topics', options: COMPLIMENT_NATURE_OPTIONS }]}>
          <Select aria-label="Thanked or not" value={filters['unacknowledged']} onChange={(event) => setFilters({ ...filters, unacknowledged: event.target.value })} style={{ width: 'auto' }}>
            <option value="">All compliments</option>
            <option value="true">Not thanked yet</option>
          </Select>
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/compliance/feedback/detail/?id=${row.id}`)}
          emptyTitle="No compliments yet"
          emptyHint={canRecord ? 'Record one when a card, call or review comes in.' : undefined}
          columns={[
            { key: 'from', header: 'From', render: (row) => <><div className="cell-title">{row.providerName ?? row.providerType}</div><div className="cell-sub">{row.reference} · {row.careHomeName}</div></> },
            { key: 'about', header: 'About', render: (row) => <><div>{row.nature}</div><div className="cell-sub">{row.details.slice(0, 90)}{row.details.length > 90 ? '…' : ''}</div></> },
            { key: 'staff', header: 'Staff named', render: (row) => (row.staffNames.length ? row.staffNames.join(', ') : <span className="muted">None</span>) },
            { key: 'received', header: 'Received', render: (row) => formatDate(row.receivedAt) },
            { key: 'thanked', header: 'Thanked', render: (row) => <StatusBadge tone={row.acknowledged ? 'g' : 'a'}>{row.acknowledged ? 'Yes' : 'Not yet'}</StatusBadge> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {recording ? (
        <RecordFeedbackPanel
          initialKind="COMPLIMENT"
          onClose={() => setRecording(false)}
          onCompliment={(saved) => router.push(`/compliance/feedback/detail/?id=${saved.id}`)}
          onComplaint={(created, canOpen) => (canOpen ? router.push(`/complaints/detail/?id=${created.id}`) : list.reload())}
        />
      ) : null}
    </>
  );
}

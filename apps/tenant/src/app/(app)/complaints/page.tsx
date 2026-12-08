'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import type { ComplaintSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { RecordFeedbackPanel } from '../../../components/feedback/RecordFeedbackPanel';
import { COMPLAINT_CATEGORY_OPTIONS, COMPLAINT_DEADLINE_OPTIONS, COMPLAINT_STATUS_OPTIONS, COMPLAINT_STATUS_TONES, DEADLINE_STATE_TONES } from '../../../constants/complaints';
import { services } from '../../../lib/api';
import { describeDeadline } from '../../../lib/complaint-deadline';
import { usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

function ComplaintsView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canLog = usePermission('complaint:create');
  const canView = usePermission('complaint:view');
  const [logging, setLogging] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({
    search: '',
    status: params.get('status') ?? '',
    category: '',
    deadlineState: params.get('deadlineState') ?? '',
    mine: params.get('mine') ?? '',
    unacknowledged: params.get('unacknowledged') ?? '',
    reopened: params.get('reopened') ?? '',
    careHomeId: careHomeContext,
  });
  const list = usePaginatedList<ComplaintSummary>((query) => services.complaints.list(query), filters);

  return (
    <>
      <PageHeader
        title="Complaints"
        subtitle="Every complaint, who is handling it and the deadlines to acknowledge and reply. Recording a complaint is not the same as investigating it."
        actions={canLog ? <button type="button" className="btn primary" onClick={() => setLogging(true)}>＋ Record feedback</button> : undefined}
      />
      {canView ? (
        <div className="card flush">
          <ListToolbar
            values={filters}
            onChange={setFilters}
            searchPlaceholder="Search by reference or name…"
            filters={[
              { key: 'status', label: 'steps', options: COMPLAINT_STATUS_OPTIONS },
              { key: 'category', label: 'topics', options: COMPLAINT_CATEGORY_OPTIONS },
              { key: 'deadlineState', label: 'deadlines', options: COMPLAINT_DEADLINE_OPTIONS },
            ]}
          >
            <Select aria-label="Whose complaints" value={filters['mine']} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} style={{ width: 'auto' }}>
              <option value="">All complaints I can see</option>
              <option value="true">Only mine to handle</option>
            </Select>
            {filters['unacknowledged'] === 'true' ? <button type="button" className="btn small" onClick={() => setFilters({ ...filters, unacknowledged: '' })}>Not acknowledged ✕</button> : null}
            {filters['reopened'] === 'true' ? <button type="button" className="btn small" onClick={() => setFilters({ ...filters, reopened: '' })}>Reopened ✕</button> : null}
          </ListToolbar>
          {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
          <DataTable
            loading={list.loading}
            rows={list.rows}
            rowKey={(row) => row.id}
            onRowClick={(row) => router.push(`/complaints/detail/?id=${row.id}`)}
            emptyTitle="No complaints to show"
            emptyHint={canLog ? 'Use “Log a complaint” when one comes in.' : undefined}
            columns={[
              { key: 'complaint', header: 'Complaint', render: (row) => <><div className="cell-title">{row.complainantName}</div><div className="cell-sub">{row.reference} · {row.careHomeName} · {row.category}</div></> },
              { key: 'received', header: 'Received', render: (row) => formatDate(row.receivedAt) },
              { key: 'handler', header: 'Handler', render: (row) => row.handlerName ?? <span className="muted">Not assigned</span> },
              { key: 'status', header: 'Step', render: (row) => <StatusFrom map={COMPLAINT_STATUS_TONES} value={row.status} /> },
              { key: 'deadline', header: 'Deadline', render: (row) => <><StatusFrom map={DEADLINE_STATE_TONES} value={row.deadlineState} /><div className="cell-sub">{describeDeadline(row)}</div></> },
            ]}
          />
          <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
        </div>
      ) : (
        <div className="card empty"><strong>You can log complaints but not read them.</strong><p>Each one goes to the people who handle complaints for the home.</p></div>
      )}
      {logging ? (
        <RecordFeedbackPanel
          initialKind="COMPLAINT"
          onClose={() => setLogging(false)}
          onComplaint={(created, canOpen) => (canOpen ? router.push(`/complaints/detail/?id=${created.id}`) : list.reload())}
          onCompliment={(saved) => router.push(`/compliance/feedback/detail/?id=${saved.id}`)}
        />
      ) : null}
    </>
  );
}

export default function ComplaintsPage() {
  return (
    <Suspense fallback={null}>
      <ComplaintsView />
    </Suspense>
  );
}

'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import type { ResidentSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { ResidentCards } from '../../../../components/residents/ResidentCards';
import { ResidentProfilePanel } from '../../../../components/residents/ResidentProfilePanel';
import { RESIDENT_GROUP_OPTIONS, RESIDENT_STATUS_OPTIONS, RESIDENT_STATUS_TONES } from '../../../../constants/residents';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

function ManageResidentsView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('resident:view');
  const canCreate = usePermission('resident:create');
  const canManageRooms = usePermission('resident:assign');
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<'list' | 'cards'>('list');
  const [filters, setFilters] = useState<Record<string, string>>({
    search: '',
    group: params.get('group') ?? '',
    status: params.get('status') ?? '',
    mine: params.get('mine') ?? '',
    dolsExpiring: params.get('dolsExpiring') ?? '',
    careHomeId: careHomeContext,
  });
  const list = usePaginatedList<ResidentSummary>((query) => services.residents.list(query), filters);

  return (
    <>
      <PageHeader
        title="Manage residents"
        subtitle="Everyone living at, or moving into, your homes. Personal and health information: access is recorded."
        actions={
          <>
            {canManageRooms ? <Link href="/residents/rooms/" className="btn">Manage rooms</Link> : null}
            {canCreate ? <button type="button" className="btn primary" onClick={() => setAdding(true)}>＋ Record an enquiry</button> : null}
          </>
        }
      />
      {canView ? (
        <>
          <div className="card flush">
            <ListToolbar
              values={filters}
              onChange={setFilters}
              searchPlaceholder="Search by name or reference…"
              filters={[{ key: 'status', label: 'stages', options: RESIDENT_STATUS_OPTIONS }]}
            >
              <Select aria-label="Who to show" value={filters['group']} onChange={(event) => setFilters({ ...filters, group: event.target.value })} style={{ width: 'auto' }}>
                {RESIDENT_GROUP_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Select>
              <Select aria-label="Whose residents" value={filters['mine']} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} style={{ width: 'auto' }}>
                <option value="">All residents I can see</option>
                <option value="true">Only those I am key worker for</option>
              </Select>
              {filters['dolsExpiring'] === 'true' ? <button type="button" className="btn small" onClick={() => setFilters({ ...filters, dolsExpiring: '' })}>Authorisation ending soon ✕</button> : null}
    <div className="seg" style={{ marginBottom: 0 }} role="group" aria-label="How to show residents">
      <button type="button" className={view === 'list' ? 'on' : undefined} onClick={() => setView('list')}>List</button>
      <button type="button" className={view === 'cards' ? 'on' : undefined} onClick={() => setView('cards')}>Cards</button>
    </div>
            </ListToolbar>
            {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
            {view === 'cards' ? <ResidentCards loading={list.loading} rows={list.rows} onOpen={(row) => router.push(`/residents/detail/?id=${row.id}`)} /> : (
            <DataTable
            hideViewToggle
              loading={list.loading}
              rows={list.rows}
              rowKey={(row) => row.id}
              onRowClick={(row) => router.push(`/residents/detail/?id=${row.id}`)}
              emptyTitle="No residents to show"
              emptyHint={canCreate ? 'Use “Record an enquiry” when someone asks about a place.' : undefined}
              columns={[
                { key: 'resident', header: 'Resident', render: (row) => <><div className="cell-title">{row.displayName}</div><div className="cell-sub">{row.reference} · {row.careHomeName}{row.ageYears !== null ? ` · ${row.ageYears} years old` : ''}</div></> },
                { key: 'room', header: 'Room', render: (row) => row.roomName ?? <span className="muted">None</span> },
                { key: 'status', header: 'Stage', render: (row) => <StatusFrom map={RESIDENT_STATUS_TONES} value={row.status} /> },
                { key: 'admitted', header: 'Moved in', render: (row) => (row.admissionDate ? formatDate(row.admissionDate) : <span className="muted">—</span>) },
                { key: 'keyWorker', header: 'Key worker', render: (row) => row.keyWorkerName ?? <span className="muted">Not assigned</span> },
                {
                  key: 'flags',
                  header: 'Notes',
                  render: (row) => (
                    <div className="row" style={{ gap: '.35rem', flexWrap: 'wrap' }}>
                      {row.hasAllergies ? <span className="badge r">Allergies</span> : null}
                      {row.dolsExpiringSoon ? <span className="badge a">Authorisation ending</span> : null}
                      {['ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'].includes(row.status) && !row.hasEmergencyContact ? <span className="badge a">No emergency contact</span> : null}
                    </div>
                  ),
                },
              ]}
            />
            )}
            <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
          </div>
        </>
      ) : (
        <div className="card empty"><strong>You can record enquiries but not read resident records.</strong><p>Each enquiry goes to the people who manage admissions for the home.</p></div>
      )}
      {adding ? <ResidentProfilePanel onClose={() => setAdding(false)} onCreated={(created, canOpen) => (canOpen ? router.push(`/residents/detail/?id=${created.id}`) : list.reload())} /> : null}
    </>
  );
}

export default function ManageResidentsPage() {
  return (
    <Suspense fallback={null}>
      <ManageResidentsView />
    </Suspense>
  );
}

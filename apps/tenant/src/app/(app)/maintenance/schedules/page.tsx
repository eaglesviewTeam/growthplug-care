'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import type { MaintenanceScheduleView } from '@growthplug-care/shared-types';
import { ConfirmDialog, DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { SchedulePanel } from '../../../../components/maintenance/SchedulePanel';
import { WORK_ORDER_PRIORITY_TONES, describeFrequency } from '../../../../constants/maintenance';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

const ACTIVE_STATE_TONES = { ON: { tone: 'g' as const, label: 'On' }, OFF: { tone: 'n' as const, label: 'Switched off' }, DUE: { tone: 'a' as const, label: 'Due now' } };

function SchedulesView() {
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canEdit = usePermission('maintenance:edit');
  const [editing, setEditing] = useState<MaintenanceScheduleView | 'new' | null>(null);
  const [turningOff, setTurningOff] = useState<MaintenanceScheduleView | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', active: params.get('view') === 'due' ? '' : 'true', due: params.get('view') === 'due' ? 'true' : '', careHomeId: careHomeContext });
  const query = useMemo(() => filters, [filters]);
  const list = usePaginatedList<MaintenanceScheduleView>((request) => services.maintenance.schedules(request), query);

  async function turnOff() {
    if (!turningOff) return;
    try {
      await services.maintenance.deactivateSchedule(turningOff.id);
      toast('Schedule switched off.');
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setTurningOff(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Planned maintenance"
        subtitle="Regular checks and services. A job is raised for the team each time one comes due."
        actions={
          <>
            <Link href="/maintenance/" className="btn">Back to jobs</Link>
            {canEdit ? <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ Plan some maintenance</button> : null}
          </>
        }
      />
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search by title…"
          filters={[{ key: 'active', label: 'schedules', options: [{ value: 'true', label: 'Switched on' }, { value: 'false', label: 'Switched off' }] }]}
        >
          {filters['due'] === 'true' ? <button type="button" className="btn small" onClick={() => setFilters({ ...filters, due: '', active: 'true' })}>Due now ✕</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={canEdit ? (row) => setEditing(row) : undefined}
          emptyTitle="No planned maintenance yet"
          emptyHint={canEdit ? 'Use “Plan some maintenance” to set up the first one.' : undefined}
          columns={[
            { key: 'title', header: 'What', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.careHomeName}{row.assetName ? ` · ${row.assetName}` : ' · whole home'}</div></> },
            { key: 'frequency', header: 'How often', render: (row) => describeFrequency(row.frequencyDays) },
            { key: 'next', header: 'Next due', render: (row) => <>{formatDate(row.nextDueAt)}{row.isDue ? <div className="cell-sub"><strong>Due now</strong></div> : null}</> },
            { key: 'who', header: 'Who does it', render: (row) => row.assigneeName ?? <span className="muted">Decided each time</span> },
            { key: 'priority', header: 'Priority', render: (row) => <StatusFrom map={WORK_ORDER_PRIORITY_TONES} value={row.priority} /> },
            { key: 'state', header: 'State', render: (row) => <StatusFrom map={ACTIVE_STATE_TONES} value={!row.isActive ? 'OFF' : row.isDue ? 'DUE' : 'ON'} /> },
            ...(canEdit ? [{ key: 'actions', header: '', render: (row: MaintenanceScheduleView) => (row.isActive ? <button type="button" className="btn small" onClick={(event) => { event.stopPropagation(); setTurningOff(row); }}>Switch off</button> : null) }] : []),
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {editing ? <SchedulePanel schedule={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={list.reload} /> : null}
      <ConfirmDialog open={!!turningOff} title="Switch off this schedule?" message="No new jobs will be raised from it. Jobs already raised carry on." confirmLabel="Switch off" danger onConfirm={turnOff} onCancel={() => setTurningOff(null)} />
    </>
  );
}

export default function SchedulesPage() {
  return (
    <Suspense fallback={null}>
      <SchedulesView />
    </Suspense>
  );
}

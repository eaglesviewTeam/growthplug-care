'use client';

import { useState } from 'react';
import type { CleaningScheduleView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusBadge, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { HousekeepingTabs } from '../../../../components/housekeeping/HousekeepingTabs';
import { ScheduleSlider } from '../../../../components/housekeeping/ScheduleSlider';
import { FREQUENCY_OPTIONS } from '../../../../constants/housekeeping';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

const frequencyLabel = (days: number) => FREQUENCY_OPTIONS.find((option) => option.value === String(days))?.label ?? `Every ${days} days`;

export default function SchedulesPage() {
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('housekeeping:create');
  const canEdit = usePermission('housekeeping:edit');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', active: '', careHomeId: careHomeContext });
  const [editing, setEditing] = useState<CleaningScheduleView | 'new' | null>(null);
  const list = usePaginatedList<CleaningScheduleView>((query) => services.housekeeping.schedules(query), { ...filters, careHomeId: careHomeContext });

  return (
    <>
      <PageHeader
        title="Cleaning schedules"
        subtitle="The cleaning rounds each home runs. A check is created automatically on the day each one falls due."
        actions={canCreate ? <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ New schedule</button> : undefined}
      />
      <HousekeepingTabs />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by area or name…" filters={[{ key: 'active', label: 'schedules', options: [{ value: 'true', label: 'Running' }, { value: 'false', label: 'Paused' }] }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={canEdit ? (row) => setEditing(row) : undefined}
          emptyTitle="No cleaning schedules yet"
          emptyHint={canCreate ? 'Use “New schedule” to set up the first round.' : undefined}
          columns={[
            { key: 'round', header: 'Round', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.area} · {row.careHomeName}</div></> },
            { key: 'how', header: 'How often', render: (row) => frequencyLabel(row.frequencyDays) },
            { key: 'who', header: 'Who', render: (row) => row.assigneeName ?? <span className="muted">Anyone</span> },
            { key: 'lines', header: 'Lines', render: (row) => `${row.checklist.length}${row.checklist.some((line) => line.critical) ? ' (some critical)' : ''}` },
            { key: 'next', header: 'Next due', render: (row) => formatDate(row.nextDueAt) },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge tone={row.isActive ? 'g' : 'n'}>{row.isActive ? 'Running' : 'Paused'}</StatusBadge> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {editing ? <ScheduleSlider schedule={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={list.reload} /> : null}
    </>
  );
}

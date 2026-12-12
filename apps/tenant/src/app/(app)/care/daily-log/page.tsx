'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CareDailyLogView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { ACTIVITY_STATE_TONES, OUTCOME_OPTIONS } from '../../../../constants/care-daily';
import { services } from '../../../../lib/api';
import { useCareHomeStore } from '../../../../store/care-home.store';
import { PersonLabel } from '../../../../components/PersonLabel';

export default function DailyLogPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ outcome: '', careHomeId });
  const list = usePaginatedList<CareDailyLogView>((query) => services.careDaily.dailyLog(query), filters);
  useEffect(() => setFilters((current) => ({ ...current, careHomeId })), [careHomeId]);

  return (
    <>
      <PageHeader title="Daily care record" subtitle="What carers have recorded against planned activities." />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} filters={[{ key: 'outcome', label: 'outcomes', options: OUTCOME_OPTIONS }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="Nothing recorded yet"
          columns={[
            { key: 'resident', header: 'Resident', render: (row) => <><div className="cell-title"><Link href={`/care/residents/journey/?id=${row.residentId}`}>{row.residentName}</Link></div><div className="cell-sub">{row.activityTitle}</div></> },
            { key: 'outcome', header: 'Outcome', render: (row) => <><StatusFrom map={ACTIVITY_STATE_TONES} value={row.outcome} />{row.note ? <div className="cell-sub">{row.note}</div> : null}</> },
            { key: 'date', header: 'Care date', render: (row) => formatDate(row.careDate) },
            { key: 'who', header: 'Recorded', render: (row) => <><PersonLabel userId={row.recordedById} name={row.recordedByName} /><div className="cell-sub">{formatDateTime(row.recordedAt)}</div></> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}

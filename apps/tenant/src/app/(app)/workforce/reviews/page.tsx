'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { WorkforceRow } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { PersonAvatar } from '../../../../components/PersonAvatar';
import { DATED_STATE_TONES } from '../../../../constants/workforce';
import { services } from '../../../../lib/api';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** Who is due, or overdue, a supervision or an appraisal. Record one on the person's own page. */
export default function SupervisionsAndAppraisalsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', careHomeId });
  useEffect(() => setFilters((current) => ({ ...current, careHomeId })), [careHomeId]);
  const list = usePaginatedList<WorkforceRow>((query) => services.workforce.list(query), filters);
  return (
    <>
      <PageHeader title="Supervisions and appraisals" subtitle="Supervision is due every two months and an appraisal every year. Open a person to record one." />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by name…" />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No staff to show"
          columns={[
            { key: 'name', header: 'Staff member', render: (row) => <div className="person-cell"><PersonAvatar userId={row.id} name={row.name} /><div><div className="cell-title"><Link href={`/workforce/detail/?id=${row.id}`}>{row.name}</Link></div><div className="cell-sub">{row.jobTitle ?? ''}</div></div></div> },
            { key: 'supervision', header: 'Supervision', render: (row) => <><StatusFrom map={DATED_STATE_TONES} value={row.supervisionState} />{row.nextSupervisionDue ? <div className="cell-sub">Next due {formatDate(row.nextSupervisionDue)}</div> : null}</> },
            { key: 'appraisal', header: 'Appraisal', render: (row) => <><StatusFrom map={DATED_STATE_TONES} value={row.appraisalState} />{row.nextAppraisalDue ? <div className="cell-sub">Next due {formatDate(row.nextAppraisalDue)}</div> : null}</> },
            { key: 'manager', header: 'Manager', render: (row) => row.manager?.displayName ?? <span className="muted">None</span> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}

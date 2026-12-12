'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { CareOversightItem } from '@growthplug-care/shared-types';
import { DataTable, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { RISK_LEVEL_TONES } from '../../constants/care';
import { services } from '../../lib/api';
import { useCareHomeStore } from '../../store/care-home.store';

/** Reviews not on any schedule: raised because something was observed, such as a flagged reading or a recent weight loss. */
export function EmergingReviews() {
  const router = useRouter();
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [kind, setKind] = useState<'FLAGGED_OBSERVATIONS' | 'WEIGHT_LOSS' | 'HIGH_RISK_OUTSTANDING'>('FLAGGED_OBSERVATIONS');
  const list = usePaginatedList<CareOversightItem>((query) => services.care.oversightItems({ ...query, kind }), { kind, careHomeId });
  return (
    <>
      <p className="muted small-text">Reviews triggered by something a carer has observed, such as a flagged reading, rather than on a set frequency.</p>
      <div className="seg" role="group" aria-label="What raised the review">
        <button type="button" className={kind === 'FLAGGED_OBSERVATIONS' ? 'on' : undefined} onClick={() => setKind('FLAGGED_OBSERVATIONS')}>Flagged readings</button>
        <button type="button" className={kind === 'WEIGHT_LOSS' ? 'on' : undefined} onClick={() => setKind('WEIGHT_LOSS')}>Weight loss</button>
        <button type="button" className={kind === 'HIGH_RISK_OUTSTANDING' ? 'on' : undefined} onClick={() => setKind('HIGH_RISK_OUTSTANDING')}>High risk, no plan</button>
      </div>
      <div className="card flush">
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => `${row.residentId}-${row.detail}`}
          onRowClick={(row) => router.push(row.link)}
          emptyTitle="Nothing has been raised"
          columns={[
            { key: 'resident', header: 'Resident', render: (row) => <><div className="cell-title">{row.residentName}</div><div className="cell-sub">{row.residentReference} · {row.careHomeName}</div></> },
            { key: 'detail', header: 'Observation', render: (row) => row.detail },
            { key: 'level', header: 'Priority', render: (row) => (row.riskLevel ? <StatusFrom map={RISK_LEVEL_TONES} value={row.riskLevel} /> : <span className="muted">Not rated</span>) },
            { key: 'date', header: 'Date', render: (row) => (row.dueDate ? formatDate(row.dueDate) : <span className="muted">&ndash;</span>) },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}

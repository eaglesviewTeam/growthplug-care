'use client';

import { useState } from 'react';
import type { RotaShiftView } from '@growthplug-care/shared-types';
import { PageHeader, Paginator, SelectField, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { MyRequestsSection } from '../../../../components/rota/MyRequestsSection';
import { ShiftRequestPanel } from '../../../../components/rota/ShiftRequestPanel';
import { ShiftList } from '../../../../components/rota/ShiftList';
import { ROTA_VIEW_OPTIONS } from '../../../../constants/rota';
import type { RotaView } from '../../../../interfaces/rota.interface';
import { services } from '../../../../lib/api';
import { rotaRange, stepRange } from '../../../../lib/rota-range';

export default function MySchedulePage() {
  const [view, setView] = useState<RotaView>('week');
  const [anchor, setAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const [swap, setSwap] = useState<RotaShiftView | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [tab, setTab] = useState<'shifts' | 'requests'>('shifts');
  const range = rotaRange(view, anchor);
  const list = usePaginatedList<RotaShiftView>((query) => services.rota.myShifts({ ...query, limit: 100 }), { ...range });
  const hours = list.rows.reduce((total, row) => total + (Date.parse(row.endAt) - Date.parse(row.startAt)) / 3_600_000 - row.breakMinutes / 60, 0);

  return (
    <>
      <PageHeader title="My schedule" subtitle={`${formatDate(range.from)}${range.to !== range.from ? ` to ${formatDate(range.to)}` : ''} · ${Math.round(hours * 10) / 10} hours rostered`} />
      <div className="row inline-fields" style={{ justifyContent: 'space-between', alignItems: 'flex-end', gap: '.75rem', marginBottom: '.9rem' }}>
        <div className="seg" role="group" aria-label="Show" style={{ marginBottom: 0 }}>
          <button type="button" className={tab === 'shifts' ? 'on' : undefined} onClick={() => setTab('shifts')}>My shifts</button>
          <button type="button" className={tab === 'requests' ? 'on' : undefined} onClick={() => setTab('requests')}>Leave and requests</button>
        </div>
        {tab === 'shifts' ? (
          <div className="row" style={{ gap: '.4rem', alignItems: 'flex-end' }}>
            <SelectField label="View" value={view} onChange={(value) => setView(value as RotaView)} options={ROTA_VIEW_OPTIONS} />
            <button type="button" className="btn small" onClick={() => setAnchor(stepRange(view, anchor, -1))}>Earlier</button>
            <button type="button" className="btn small" onClick={() => setAnchor(stepRange(view, anchor, 1))}>Later</button>
          </div>
        ) : null}
      </div>
      {tab === 'shifts' && list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      {tab === 'shifts' && !list.loading && !list.rows.length ? <div className="card empty"><strong>No published shifts for these dates</strong></div> : null}
      {tab === 'shifts' ? <>
        <ShiftList rows={list.rows} showPerson={false} actionLabel="Swap or give up" onOpen={setSwap} />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </> : null}
      {tab === 'requests' ? <MyRequestsSection refresh={refresh} /> : null}
      {swap ? <ShiftRequestPanel shift={swap} kind="SWAP" onClose={() => setSwap(null)} onSaved={() => setRefresh((value) => value + 1)} /> : null}
    </>
  );
}

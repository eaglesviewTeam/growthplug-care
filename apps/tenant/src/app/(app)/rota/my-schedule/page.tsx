'use client';

import { useState } from 'react';
import type { RotaShiftView } from '@growthplug-care/shared-types';
import { PageHeader, Paginator, SelectField, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { RotaTabs } from '../../../../components/rota/RotaTabs';
import { ShiftList } from '../../../../components/rota/ShiftList';
import { ROTA_VIEW_OPTIONS } from '../../../../constants/rota';
import type { RotaView } from '../../../../interfaces/rota.interface';
import { services } from '../../../../lib/api';
import { rotaRange, stepRange } from '../../../../lib/rota-range';

export default function MySchedulePage() {
  const [view, setView] = useState<RotaView>('week');
  const [anchor, setAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const range = rotaRange(view, anchor);
  const list = usePaginatedList<RotaShiftView>((query) => services.rota.myShifts({ ...query, limit: 100 }), { ...range });

  return (
    <>
      <PageHeader title="My schedule" subtitle={`${formatDate(range.from)}${range.to !== range.from ? ` to ${formatDate(range.to)}` : ''}`} />
      <RotaTabs />
      <div className="card row">
        <SelectField label="View" value={view} onChange={(value) => setView(value as RotaView)} options={ROTA_VIEW_OPTIONS} />
        <button type="button" className="btn" onClick={() => setAnchor(stepRange(view, anchor, -1))}>Earlier</button>
        <button type="button" className="btn" onClick={() => setAnchor(stepRange(view, anchor, 1))}>Later</button>
      </div>
      {list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      {!list.loading && !list.rows.length ? <div className="card empty" style={{ marginTop: '1rem' }}><strong>No published shifts for these dates</strong></div> : null}
      <div style={{ marginTop: '1rem' }}><ShiftList rows={list.rows} showPerson={false} /></div>
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </>
  );
}

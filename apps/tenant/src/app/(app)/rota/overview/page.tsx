'use client';

import { useEffect, useState } from 'react';
import type { RotaOverview } from '@growthplug-care/shared-types';
import { PageHeader, TextField, formatDate } from '@growthplug-care/shared-ui';
import { ShiftOverviewRoles } from '../../../../components/rota/ShiftOverviewRoles';
import { ShiftOverviewShifts } from '../../../../components/rota/ShiftOverviewShifts';
import { ROTA_OVERVIEW_TILES, SHIFT_OVERVIEW_PERIODS, SHIFT_OVERVIEW_PURPOSE } from '../../../../constants/rota';
import type { ShiftOverviewLayout } from '../../../../interfaces/shift-overview.interface';
import type { RotaView } from '../../../../interfaces/rota.interface';
import { services } from '../../../../lib/api';
import { rotaRange, stepRange } from '../../../../lib/rota-range';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function RotaOverviewPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [anchor, setAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<RotaOverview | null>(null);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState<RotaView>('week');
  const [layout, setLayout] = useState<ShiftOverviewLayout>('list');
  const { from, to } = rotaRange(period, anchor);

  useEffect(() => {
    setData(null);
    setError('');
    services.rotaStaffing.overview({ ...(careHomeId ? { careHomeId } : {}), from, to }).then(setData).catch((failure) => setError(messageOf(failure)));
  }, [careHomeId, from, to]);

  return (
    <>
      <PageHeader title="Shift overview" subtitle={period === 'day' ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}`} />
      <p className="muted small-text" style={{ margin: '0 0 .75rem' }}><strong>What is this for?</strong> {SHIFT_OVERVIEW_PURPOSE}</p>
      <div className="card row">
        <div className="seg" role="group" aria-label="Period">
          {SHIFT_OVERVIEW_PERIODS.map((option) => <button key={option.value} type="button" className={period === option.value ? 'on' : undefined} onClick={() => setPeriod(option.value)}>{option.label}</button>)}
        </div>
        <TextField label="Date" type="date" value={anchor} onChange={(value) => value && setAnchor(value)} />
        <button type="button" className="btn" onClick={() => setAnchor(stepRange(period, anchor, -1))}>Earlier</button>
        <button type="button" className="btn" onClick={() => setAnchor(stepRange(period, anchor, 1))}>Later</button>
        <div className="seg" role="group" aria-label="How to show shifts">
          <button type="button" className={layout === 'list' ? 'on' : undefined} onClick={() => setLayout('list')}>List</button>
          <button type="button" className={layout === 'calendar' ? 'on' : undefined} onClick={() => setLayout('calendar')}>Calendar</button>
        </div>
      </div>
      {!careHomeId ? <p className="muted small-text" style={{ margin: '.5rem 0 0' }}>Showing every care home you can see. Choose one at the top to look at it alone.</p> : null}
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {data ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginTop: '1rem' }}>
          {ROTA_OVERVIEW_TILES.map((tile) => <div key={tile.key} className="card"><div className="muted small-text">{tile.label}</div><strong style={{ fontSize: '1.5rem' }}>{data[tile.key]}</strong></div>)}
        </div>
      ) : null}
      {data ? <ShiftOverviewRoles roles={data.byRole} /> : null}
      {data ? <ShiftOverviewShifts shifts={data.shifts} layout={layout} /> : null}
    </>
  );
}

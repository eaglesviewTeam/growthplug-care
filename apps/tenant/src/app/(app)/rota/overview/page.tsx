'use client';

import { useEffect, useState } from 'react';
import type { RotaOverview } from '@growthplug-care/shared-types';
import { PageHeader, TextField, formatDate } from '@growthplug-care/shared-ui';
import { RotaTabs } from '../../../../components/rota/RotaTabs';
import { ROTA_OVERVIEW_TILES } from '../../../../constants/rota';
import { services } from '../../../../lib/api';
import { rotaRange, stepRange } from '../../../../lib/rota-range';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function RotaOverviewPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [anchor, setAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<RotaOverview | null>(null);
  const [error, setError] = useState('');
  const { from, to } = rotaRange('week', anchor);

  useEffect(() => {
    setData(null);
    setError('');
    if (careHomeId) services.rotaStaffing.overview({ careHomeId, from, to }).then(setData).catch((failure) => setError(messageOf(failure)));
  }, [careHomeId, from, to]);

  return (
    <>
      <PageHeader title="Workforce overview" subtitle={`Week of ${formatDate(from)}`} />
      <RotaTabs />
      <div className="card row">
        <TextField label="Week containing" type="date" value={anchor} onChange={(value) => value && setAnchor(value)} />
        <button type="button" className="btn" onClick={() => setAnchor(stepRange('week', anchor, -1))}>Earlier</button>
        <button type="button" className="btn" onClick={() => setAnchor(stepRange('week', anchor, 1))}>Later</button>
      </div>
      {!careHomeId ? <div className="card empty" style={{ marginTop: '1rem' }}><strong>Choose a care home to see its figures</strong></div> : null}
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {data ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginTop: '1rem' }}>
          {ROTA_OVERVIEW_TILES.map((tile) => <div key={tile.key} className="card"><div className="muted small-text">{tile.label}</div><strong style={{ fontSize: '1.5rem' }}>{data[tile.key]}</strong></div>)}
        </div>
      ) : null}
    </>
  );
}

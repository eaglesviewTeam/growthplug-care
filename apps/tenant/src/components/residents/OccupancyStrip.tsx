import type { OccupancyRow } from '@growthplug-care/shared-types';
import { KpiCard } from '@growthplug-care/shared-ui';

/** Beds at a glance: totals first, then each home with the numbers written out beside the bar. */
export function OccupancyStrip({ rows, showHomes = true }: { rows: OccupancyRow[]; showHomes?: boolean }) {
  if (!rows.length) return null;
  const beds = rows.reduce((total, row) => total + row.beds, 0);
  const occupied = rows.reduce((total, row) => total + row.occupied, 0);
  const reserved = rows.reduce((total, row) => total + row.reserved, 0);
  const available = rows.reduce((total, row) => total + row.available, 0);
  const percent = beds ? Math.round((occupied / beds) * 100) : 0;
  return (
    <>
      <div className="grid kpis compact">
        <KpiCard label="Beds in use" value={`${percent}%`} detail={`${occupied} of ${beds} beds`} tone={percent >= 98 ? 'a' : 'g'} />
        <KpiCard label="Available beds" value={available} detail={reserved ? `${reserved} held for an offer` : 'None held'} />
      </div>
      {showHomes && rows.length > 1 ? <OccupancyByHome rows={rows} /> : null}
    </>
  );
}

/** Each home's beds with a thin bar, a few to a row so the card stays short. */
export function OccupancyByHome({ rows }: { rows: OccupancyRow[] }) {
  return (
    <div className="card" style={{ marginBottom: '1rem', padding: '.6rem .9rem' }}>
      <h3 style={{ margin: '0 0 .4rem', fontSize: '.95rem' }}>By home</h3>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '.5rem 1.25rem' }}>
        {rows.map((row) => (
          <div key={row.careHomeId}>
            <div className="row between small-text"><strong>{row.careHomeName}</strong><span className="muted">{row.occupancyPercent}% · {row.occupied}/{row.beds} beds · {row.available} free</span></div>
            <div role="img" aria-label={`${row.occupancyPercent}% of beds in use`} style={{ height: 6, borderRadius: 3, background: 'var(--border)', marginTop: '.25rem', overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, row.occupancyPercent)}%`, height: '100%', background: 'var(--blue)' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

import type { IpcTrendSeries } from '@growthplug-care/shared-types';
import { IPC_SCORE_LOW } from '../../constants/housekeeping';

const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });

/** The average overall score per month for each home, as bars with the number beside them so no one has to read the bar. */
export function IpcTrendTable({ series }: { series: IpcTrendSeries[] }) {
  if (!series.length) return <div className="card empty"><strong>No audits in this period</strong><p>Record an audit to start the trend.</p></div>;
  return (
    <div className="stack">
      {series.map((home) => (
        <div key={home.careHomeId} className="card">
          <h3 style={{ marginTop: 0 }}>{home.careHomeName}</h3>
          <div className="table-wrap">
            <table>
              <caption className="sr-only">{`Monthly average IPC audit score for ${home.careHomeName}`}</caption>
              <thead><tr><th scope="col">Month</th><th scope="col">Overall</th><th scope="col">Hand hygiene</th><th scope="col">PPE</th><th scope="col">Environment</th><th scope="col">Audits</th></tr></thead>
              <tbody>
                {home.points.map((point) => (
                  <tr key={point.month}>
                    <th scope="row" style={{ fontWeight: 600 }}>{monthLabel(point.month)}</th>
                    <td style={{ minWidth: 150 }}>
                      {point.overall === null ? <span className="muted">No audit</span> : (
                        <div className="row" style={{ gap: '.5rem' }}>
                          <div className={`bar${point.overall < IPC_SCORE_LOW ? ' a' : ''}`} aria-hidden="true"><i style={{ width: `${point.overall}%` }} /></div>
                          <strong>{point.overall}</strong>{point.overall < IPC_SCORE_LOW ? <span className="badge a">Below {IPC_SCORE_LOW}</span> : null}
                        </div>
                      )}
                    </td>
                    <td>{point.handHygiene ?? '–'}</td>
                    <td>{point.ppe ?? '–'}</td>
                    <td>{point.environment ?? '–'}</td>
                    <td>{point.audits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

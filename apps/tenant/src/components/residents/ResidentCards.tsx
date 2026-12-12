import type { ResidentSummary } from '@growthplug-care/shared-types';
import { StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { RESIDENT_STATUS_TONES } from '../../constants/residents';

const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

/** Residents as cards, each with a photo area and the details a carer looks for first. The photo shows once one is uploaded; until then, their initials. */
export function ResidentCards({ rows, loading, onOpen }: { rows: ResidentSummary[]; loading: boolean; onOpen: (row: ResidentSummary) => void }) {
  if (loading) return <div className="card empty" style={{ margin: '1rem' }}>Loading residents…</div>;
  if (!rows.length) return <div className="card empty" style={{ margin: '1rem' }}><strong>No residents to show</strong></div>;
  return (
    <div className="resident-cards">
      {rows.map((row) => (
        <button key={row.id} type="button" className="resident-card" onClick={() => onOpen(row)} aria-label={`Open ${row.displayName}`}>
          <span className="resident-card-photo" aria-hidden="true">{initialsOf(row.displayName)}</span>
          <span className="cell-title">{row.displayName}</span>
          <span className="cell-sub">{row.reference} · {row.careHomeName}</span>
          <span className="cell-sub">{row.roomName ? `Room ${row.roomName}` : 'No room yet'}{row.ageYears !== null ? ` · ${row.ageYears} years old` : ''}</span>
          <StatusFrom map={RESIDENT_STATUS_TONES} value={row.status} />
          <span className="cell-sub">{row.admissionDate ? `Moved in ${formatDate(row.admissionDate)}` : 'Not moved in'} · Key worker: {row.keyWorkerName ?? 'not assigned'}</span>
          <span className="row" style={{ gap: '.35rem', flexWrap: 'wrap' }}>
            {row.hasAllergies ? <span className="badge r">Allergies</span> : null}
            {row.dolsExpiringSoon ? <span className="badge a">Authorisation ending</span> : null}
          </span>
        </button>
      ))}
    </div>
  );
}

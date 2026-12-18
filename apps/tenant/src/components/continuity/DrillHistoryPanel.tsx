'use client';

import { useEffect, useState } from 'react';
import type { PreparednessCheckDetail, PreparednessCheckSummary } from '@growthplug-care/shared-types';
import { SideSlider, StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { CHECK_OUTCOME_TONES } from '../../constants/continuity';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** Each time a drill was done: how it went, who took part and who missed it. */
export function DrillHistoryPanel({ check, onClose }: { check: PreparednessCheckSummary; onClose: () => void }) {
  const [detail, setDetail] = useState<PreparednessCheckDetail | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    services.continuity.check(check.id).then(setDetail).catch((caught) => setError(messageOf(caught)));
  }, [check.id]);

  return (
    <SideSlider title={`Who took part: ${check.title}`} open onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {!detail && !error ? <div className="skeleton" style={{ height: 80 }} /> : null}
      {detail && !detail.records.length ? <p className="muted">Nothing has been recorded yet.</p> : null}
      {detail?.records.map((record) => (
        <div key={record.id} className="card" style={{ marginBottom: '1rem' }}>
          <div className="row between">
            <strong>{formatDate(record.performedAt)}</strong>
            <StatusFrom map={CHECK_OUTCOME_TONES} value={record.outcome} />
          </div>
          <div className="cell-sub">Recorded by {record.performedByName}{record.participants !== null ? ` · ${record.participants} took part` : ''}</div>
          {record.attended.length || record.absent.length ? (
            <>
              <p style={{ marginBottom: '.2rem' }}><strong>Took part ({record.attended.length})</strong></p>
              <div>{record.attended.length ? record.attended.map((person) => person.name).join(', ') : <span className="muted">Nobody</span>}</div>
              <p style={{ marginBottom: '.2rem' }}><strong style={{ color: 'var(--red, #b42318)' }}>Missed it ({record.absent.length})</strong></p>
              <div>{record.absent.length ? record.absent.map((person) => `${person.name}${person.jobTitle ? ` (${person.jobTitle})` : ''}`).join(', ') : <span className="muted">Nobody missed it</span>}</div>
            </>
          ) : <p className="muted small-text" style={{ marginBottom: 0 }}>Names were not recorded for this one.</p>}
          {record.notes ? <p className="small-text" style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{record.notes}</p> : null}
        </div>
      ))}
    </SideSlider>
  );
}

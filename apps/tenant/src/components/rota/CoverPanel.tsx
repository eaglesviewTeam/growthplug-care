'use client';

import { useEffect, useState } from 'react';
import type { CoverCandidate } from '@growthplug-care/shared-types';
import { SideSlider, toast } from '@growthplug-care/shared-ui';
import { COVER_AVAILABILITY_LABELS } from '../../constants/rota';
import type { CoverPanelProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

export function CoverPanel({ shiftId, detail, onClose, onSaved }: CoverPanelProps) {
  const [candidates, setCandidates] = useState<CoverCandidate[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    services.rotaStaffing.cover(shiftId).then(setCandidates).catch((failure) => setError(messageOf(failure)));
  }, [shiftId]);

  async function assign(userId: string) {
    try {
      await services.rotaStaffing.assign(shiftId, userId);
      toast('Cover assigned.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  return (
    <SideSlider title="Find cover" open onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>{detail} Suggestions are ordered by availability and hours; the choice is yours.</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {candidates && !candidates.length ? <p>Nobody else works shifts in this home.</p> : null}
      <ul className="timeline">
        {(candidates ?? []).map((candidate) => (
          <li key={candidate.userId} className="row between">
            <div style={{ flex: 1, minWidth: 180 }}>
              <div className="cell-title">{candidate.name}</div>
              <div className="cell-sub">{[candidate.blocker ?? COVER_AVAILABILITY_LABELS[candidate.availability], `${candidate.weekHours} hours that week`, ...candidate.warnings].join(' · ')}</div>
            </div>
            <button type="button" className="btn small" disabled={!!candidate.blocker} onClick={() => assign(candidate.userId)}>Assign</button>
          </li>
        ))}
      </ul>
    </SideSlider>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { ROTA_FLAG_LABELS, type RotaFlag } from '@growthplug-care/shared-types';
import { PageHeader, TextField, formatDate } from '@growthplug-care/shared-ui';
import { CoverPanel } from '../../../../components/rota/CoverPanel';
import { services } from '../../../../lib/api';
import { rotaRange, stepRange } from '../../../../lib/rota-range';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function CoveragePage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canEdit = usePermission('rota:edit', careHomeId || undefined);
  const [anchor, setAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const [flags, setFlags] = useState<RotaFlag[] | null>(null);
  const [covering, setCovering] = useState<RotaFlag | null>(null);
  const [error, setError] = useState('');
  const { from, to } = rotaRange('week', anchor);

  const load = useCallback(() => {
    setError('');
    setFlags(null);
    if (careHomeId) services.rotaStaffing.flags({ careHomeId, from, to }).then(setFlags).catch((failure) => setError(messageOf(failure)));
  }, [careHomeId, from, to]);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader title="Gaps and cover" subtitle={`Week of ${formatDate(from)}. These are prompts for your judgement, alongside what residents need.`} />
      <div className="card row">
        <TextField label="Week containing" type="date" value={anchor} onChange={(value) => value && setAnchor(value)} />
        <button type="button" className="btn" onClick={() => setAnchor(stepRange('week', anchor, -1))}>Earlier</button>
        <button type="button" className="btn" onClick={() => setAnchor(stepRange('week', anchor, 1))}>Later</button>
      </div>
      {!careHomeId ? <div className="card empty" style={{ marginTop: '1rem' }}><strong>Choose a care home to check its rota</strong></div> : null}
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {careHomeId && flags && !flags.length ? <div className="card empty" style={{ marginTop: '1rem' }}><strong>Nothing flagged this week</strong></div> : null}
      {flags?.length ? (
        <div className="card" style={{ marginTop: '1rem' }}>
          <ul className="timeline">
            {flags.map((flag, index) => (
              <li key={`${flag.kind}-${flag.shiftId}-${flag.date}-${index}`} className="row between">
                <div style={{ flex: 1, minWidth: 180 }}>
                  <div className="cell-title">{ROTA_FLAG_LABELS[flag.kind]}{flag.userName ? ` · ${flag.userName}` : ''}</div>
                  <div className="cell-sub">{formatDate(flag.date)} · {flag.detail}</div>
                </div>
                {canEdit && flag.shiftId ? <button type="button" className="btn small" onClick={() => setCovering(flag)}>Find cover</button> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {covering?.shiftId ? <CoverPanel shiftId={covering.shiftId} detail={`${formatDate(covering.date)}: ${ROTA_FLAG_LABELS[covering.kind].toLowerCase()}.`} onClose={() => setCovering(null)} onSaved={load} /> : null}
    </>
  );
}

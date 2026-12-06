'use client';

import { useEffect, useState } from 'react';
import { StatusBadge, TextAreaField, formatDate, toast } from '@growthplug-care/shared-ui';
import type { CareChangeRequestView } from '@growthplug-care/shared-types';
import { CHANGE_REQUEST_TONES } from '../../constants/care-approval';
import type { ChangeRequestsCardProps } from '../../interfaces/care-approval.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

/** Carers ask for a change here; a manager accepts it and writes the new version, or says why not. */
export function ChangeRequestsCard({ planId, careHomeId, inUse }: ChangeRequestsCardProps) {
  const canAsk = usePermission('clinical:create', careHomeId);
  const canDecide = usePermission('clinical:approve', careHomeId);
  const [rows, setRows] = useState<CareChangeRequestView[]>([]);
  const [text, setText] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    services.careApprovals.changeRequests(planId).then(setRows).catch(() => setRows([]));
  }, [planId]);

  async function run(action: () => Promise<CareChangeRequestView[]>) {
    try {
      setRows(await action());
      setText('');
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <div className="card">
      <h3>Change requests</h3>
      {!rows.length ? <p className="muted">No changes have been requested.</p> : null}
      <ul className="timeline">
        {rows.map((row) => (
          <li key={row.id} style={{ display: 'block' }}>
            <div className="row between"><strong>{row.requestedByName}, {formatDate(row.requestedAt)}</strong><StatusBadge tone={CHANGE_REQUEST_TONES[row.status].tone}>{CHANGE_REQUEST_TONES[row.status].label}</StatusBadge></div>
            <p style={{ whiteSpace: 'pre-wrap' }}>{row.description}</p>
            {row.decidedByName ? <div className="cell-sub">{row.decidedByName}{row.decisionNote ? `: ${row.decisionNote}` : ''}</div> : null}
            {row.status === 'OPEN' && canDecide ? (
              <>
                <TextAreaField label="Note (needed to decline)" value={notes[row.id] ?? ''} onChange={(value) => setNotes({ ...notes, [row.id]: value })} rows={2} />
                <div className="row"><button type="button" className="btn small primary" onClick={() => run(() => services.careApprovals.decideChange(row.id, { decision: 'ACCEPT', note: notes[row.id] }))}>Accept</button><button type="button" className="btn small danger" onClick={() => run(() => services.careApprovals.decideChange(row.id, { decision: 'DECLINE', note: notes[row.id] }))}>Decline</button></div>
              </>
            ) : null}
          </li>
        ))}
      </ul>
      {inUse && canAsk ? (
        <>
          <TextAreaField label="Ask for a change to this plan" value={text} onChange={setText} rows={3} />
          <button type="button" className="btn" disabled={text.trim().length < 5} onClick={() => run(() => services.careApprovals.requestChange(planId, text))}>Send to a manager</button>
        </>
      ) : null}
    </div>
  );
}

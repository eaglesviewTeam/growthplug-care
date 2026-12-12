'use client';

import { useCallback, useEffect, useState } from 'react';
import { describeGpReview } from '@growthplug-care/shared-types';
import type { MedicationGpReviewView } from '@growthplug-care/shared-types';
import { TextField, formatDateTime, toast } from '@growthplug-care/shared-ui';
import type { GpReviewCardProps } from '../../../interfaces/medication-administration.interface';
import { isoDay } from '../../../lib/care-dates';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { messageOf } from '../../../lib/validation';

/** Staff write down that a GP reviewed the medicine list. The GP does not sign in, so this is a note. */
export function GpReviewCard({ residentId, careHomeId }: GpReviewCardProps) {
  const canRecord = usePermission('medication:approve', careHomeId);
  const [reviews, setReviews] = useState<MedicationGpReviewView[]>([]);
  const [adding, setAdding] = useState(false);
  const [reviewedOn, setReviewedOn] = useState(() => isoDay(new Date()));
  const [gpName, setGpName] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    services.careMedication.gpReviews(residentId).then(setReviews).catch(() => setReviews([]));
  }, [residentId]);
  useEffect(load, [load]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.careMedication.recordGpReview(residentId, { reviewedOn, gpName, note: note || undefined });
      toast('GP review recorded.');
      setAdding(false);
      setGpName('');
      setNote('');
      load();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ marginTop: '1rem' }}>
      <h3 style={{ marginTop: 0 }}>GP review of this list</h3>
      <p className="muted small-text">A staff note. The GP does not sign in, so this records that staff were told the list was reviewed.</p>
      {reviews.length ? reviews.map((review) => <p key={review.id} className="small-text"><strong>{describeGpReview(review)}</strong>{review.note ? ` · ${review.note}` : ''} · noted by {review.recordedByName}, {formatDateTime(review.recordedAt)}</p>) : <p className="muted small-text">No GP review has been recorded yet.</p>}
      {canRecord && !adding ? <button type="button" className="btn" onClick={() => setAdding(true)}>Record a GP review</button> : null}
      {adding ? (
        <div>
          {error ? <div className="alert r" role="alert">{error}</div> : null}
          <TextField label="Date the GP reviewed it" type="date" value={reviewedOn} onChange={setReviewedOn} />
          <TextField label="GP name" value={gpName} onChange={setGpName} />
          <TextField label="Note (optional)" value={note} onChange={setNote} />
          <button type="button" className="btn" onClick={() => setAdding(false)}>Cancel</button>{' '}
          <button type="button" className="btn primary" onClick={save} disabled={busy || !gpName.trim()}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      ) : null}
    </div>
  );
}

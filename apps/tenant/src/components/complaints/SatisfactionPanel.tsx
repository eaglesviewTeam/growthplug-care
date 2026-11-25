'use client';

import { useState } from 'react';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import type { ComplaintDetail } from '@growthplug-care/shared-types';
import { SATISFACTION_LABELS } from '../../constants/complaints';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** How the complainant felt about the way it was handled, 1 to 5. */
export function SatisfactionPanel({ complaint, onSaved }: { complaint: ComplaintDetail; onSaved: () => void }) {
  const [rating, setRating] = useState(complaint.satisfactionRating ?? 0);
  const [comments, setComments] = useState(complaint.satisfactionComments ?? '');
  const [busy, setBusy] = useState(false);
  const canRecord = complaint.permissions.canRecordSatisfaction;

  async function save() {
    if (!rating) return toast('Choose a rating first.', 'error');
    setBusy(true);
    try {
      await services.complaints.recordSatisfaction(complaint.id, rating, comments.trim() || undefined);
      toast('Feedback recorded.');
      onSaved();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!canRecord && !complaint.satisfactionRating) return null;
  return (
    <div className="card">
      <h3>Complainant’s feedback</h3>
      {canRecord ? (
        <>
          <div role="radiogroup" aria-label="How satisfied was the complainant" className="row" style={{ flexWrap: 'wrap' }}>
            {[1, 2, 3, 4, 5].map((value) => (
              <button key={value} type="button" role="radio" aria-checked={rating === value} className={`btn small${rating === value ? ' primary' : ''}`} style={{ minHeight: 44, minWidth: 44 }} onClick={() => setRating(value)}>{value}</button>
            ))}
          </div>
          <p className="muted small-text">{rating ? `${rating} out of 5: ${SATISFACTION_LABELS[rating]}` : '1 is very unhappy, 5 is very happy.'}</p>
          <TextAreaField label="Their comments" value={comments} onChange={setComments} rows={2} />
          <button type="button" className="btn small primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save feedback'}</button>
        </>
      ) : (
        <p style={{ margin: 0 }}><strong>{complaint.satisfactionRating} out of 5</strong>: {SATISFACTION_LABELS[complaint.satisfactionRating ?? 0]}{complaint.satisfactionComments ? ` — “${complaint.satisfactionComments}”` : ''}</p>
      )}
    </div>
  );
}

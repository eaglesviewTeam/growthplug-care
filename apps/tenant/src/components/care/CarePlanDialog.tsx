'use client';

import { useState } from 'react';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { CareReviewOutcome } from '@growthplug-care/shared-types';
import { REVIEW_OUTCOME_OPTIONS } from '../../constants/care';
import type { CarePlanDialogProps, ReviewForm } from '../../interfaces/care.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

const COPY = {
  approve: { title: 'Approve this care plan', button: 'Approve and start using it' },
  review: { title: 'Record a review', button: 'Save the review' },
  archive: { title: 'Archive this care plan', button: 'Archive the plan' },
} as const;

/** The three decisions on a plan that need a few words: approve, review and archive. */
export function CarePlanDialog({ plan, mode, onClose, onDone }: CarePlanDialogProps) {
  const [comments, setComments] = useState('');
  const [reviewDate, setReviewDate] = useState('');
  const [reason, setReason] = useState('');
  const [review, setReview] = useState<ReviewForm>({ outcome: 'NO_CHANGE', notes: '', residentInvolved: false, familyInvolved: false, nextReviewAt: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const copy = COPY[mode];

  async function save() {
    setBusy(true);
    setError('');
    try {
      if (mode === 'approve') await services.care.plans.approve(plan.id, { comments, ...(reviewDate ? { reviewDate: new Date(`${reviewDate}T12:00:00Z`).toISOString() } : {}) });
      else if (mode === 'review') await services.care.plans.review(plan.id, { ...review, nextReviewAt: review.nextReviewAt ? new Date(`${review.nextReviewAt}T12:00:00Z`).toISOString() : undefined });
      else await services.care.plans.archive(plan.id, reason);
      toast(mode === 'approve' ? 'Plan approved.' : mode === 'review' ? 'Review recorded.' : 'Plan archived.');
      onDone();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={copy.title}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className={`btn ${mode === 'archive' ? 'danger' : 'primary'}`} onClick={save} disabled={busy}>{busy ? 'Saving…' : copy.button}</button></>}
    >
      <p className="muted small-text" style={{ marginTop: 0 }}>{plan.reference} · {plan.domain}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {mode === 'approve' ? (
        <>
          <p>Once approved, this plan is the one staff follow{plan.supersedesId ? ' and it replaces the earlier version' : ''}.</p>
          <TextField label="Next review date" type="date" value={reviewDate} onChange={setReviewDate} hint="Leave blank to use the usual interval for this area of care." />
          <TextAreaField label="Comment (optional)" value={comments} onChange={setComments} rows={3} />
        </>
      ) : null}
      {mode === 'review' ? (
        <>
          <SelectField label="What came of the review?" value={review.outcome} onChange={(value) => setReview({ ...review, outcome: value as CareReviewOutcome })} options={REVIEW_OUTCOME_OPTIONS} />
          <TextAreaField label={review.outcome === 'NO_CHANGE' ? 'Notes (optional)' : 'What needs to change, or why is it escalated?'} value={review.notes} onChange={(value) => setReview({ ...review, notes: value })} rows={4} required={review.outcome !== 'NO_CHANGE'} />
          <CheckboxField label="The resident took part in the review" checked={review.residentInvolved} onChange={(value) => setReview({ ...review, residentInvolved: value })} />
          <CheckboxField label="Their family or representative took part" checked={review.familyInvolved} onChange={(value) => setReview({ ...review, familyInvolved: value })} />
          <TextField label="Next review date" type="date" value={review.nextReviewAt} onChange={(value) => setReview({ ...review, nextReviewAt: value })} hint="Leave blank to use the usual interval." />
          {review.outcome === 'UPDATED' ? <div className="alert b" role="note"><span>After saving, use <strong>Write a new version</strong> to make the changes. The current plan stays in use until the new one is approved.</span></div> : null}
        </>
      ) : null}
      {mode === 'archive' ? <TextAreaField label="Why is it being archived?" value={reason} onChange={setReason} rows={3} required /> : null}
    </SideSlider>
  );
}

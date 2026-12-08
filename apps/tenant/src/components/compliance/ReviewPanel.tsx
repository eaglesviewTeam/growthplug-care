'use client';

import { useState } from 'react';
import type { ComplianceAssignmentDetail, EvidenceView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, formatFileSize, toast } from '@growthplug-care/shared-ui';
import { OUTCOMES_NEEDING_COMMENT, REVIEW_OUTCOMES } from '../../constants/compliance';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import type { ReviewFormState } from '../../interfaces/compliance.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, type FieldErrors } from '../../lib/validation';

interface ReviewPanelProps {
  detail: ComplianceAssignmentDetail;
  evidence: EvidenceView[];
  onClose: () => void;
  onSubmitted: () => void;
}

export function ReviewPanel({ detail, evidence, onClose, onSubmitted }: ReviewPanelProps) {
  const today = new Date().toISOString().slice(0, 10);
  const canSetNextReview = usePermission('compliance:edit', detail.row.careHomeId);
  const [form, setForm] = useState<ReviewFormState>({ newStatus: '', reviewDate: today, comments: '', identifiedIssues: '', recommendedActions: '', nextReviewDate: '', riskAssessment: '', reviewPeriod: '', evidenceIds: [] });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const needsEvidence = form.newStatus === 'COMPLIANT' && !!detail.requirement.evidenceRequired;

  async function submit() {
    const found: FieldErrors = {};
    if (!form.newStatus) found['newStatus'] = 'Choose the result of this review.';
    if (OUTCOMES_NEEDING_COMMENT.includes(form.newStatus) && !form.comments.trim()) found['comments'] = 'Add a comment explaining this result.';
    if (needsEvidence && !form.evidenceIds.length) found['evidence'] = 'Attach the evidence this requirement asks for.';
    if (form.reviewDate > today) found['reviewDate'] = 'A review cannot be dated in the future.';
    if (form.nextReviewDate && form.nextReviewDate <= today) found['nextReviewDate'] = 'Choose a date in the future.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await services.compliance.submitReview(detail.row.assignmentId, {
        newStatus: form.newStatus,
        reviewDate: form.reviewDate || undefined,
        comments: form.comments || undefined,
        identifiedIssues: form.identifiedIssues || undefined,
        recommendedActions: form.recommendedActions || undefined,
        nextReviewDate: canSetNextReview && form.nextReviewDate ? form.nextReviewDate : undefined,
        riskAssessment: form.riskAssessment || undefined,
        reviewPeriod: form.reviewPeriod || undefined,
        evidenceIds: form.evidenceIds,
      });
      toast('Review submitted for approval.');
      onSubmitted();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Review this requirement"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={submit} disabled={busy}>{busy ? 'Submitting…' : 'Submit for approval'}</button></>}
    >
      <p className="muted" style={{ marginTop: 0 }}><strong>{detail.requirement.title}</strong> in {detail.row.careHomeName}. A manager will check your answer before the status changes.</p>
      {detail.requirement.evidenceRequired ? <div className="alert b"><span>Evidence expected: {detail.requirement.evidenceRequired}</span></div> : null}
      <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
        <legend style={{ fontWeight: 600, marginBottom: '.4rem' }}>What is the result? *</legend>
        <div className="stack" style={{ gap: '.5rem' }}>
          {REVIEW_OUTCOMES.map((outcome) => (
            <label key={outcome.value} className="card" style={{ display: 'flex', gap: '.7rem', cursor: 'pointer', borderColor: form.newStatus === outcome.value ? 'var(--primary)' : undefined, padding: '.8rem 1rem' }}>
              <input type="radio" name="outcome" value={outcome.value} checked={form.newStatus === outcome.value} onChange={() => setForm({ ...form, newStatus: outcome.value })} style={{ width: 20, height: 20 }} />
              <span><strong>{outcome.label}</strong><span className="cell-sub" style={{ display: 'block' }}>{outcome.hint}</span></span>
            </label>
          ))}
        </div>
        {errors['newStatus'] ? <span className="error" role="alert">{errors['newStatus']}</span> : null}
      </fieldset>
      <TextAreaField label="Comments" value={form.comments} onChange={(value) => setForm({ ...form, comments: value })} error={errors['comments']} required={OUTCOMES_NEEDING_COMMENT.includes(form.newStatus)} hint="What did you check, and what did you find?" />
      <TextAreaField label="Identified issues" value={form.identifiedIssues} onChange={(value) => setForm({ ...form, identifiedIssues: value })} hint="Describe any gaps that are still outstanding." rows={3} />
      <TextAreaField label="Recommended actions" value={form.recommendedActions} onChange={(value) => setForm({ ...form, recommendedActions: value })} hint="What needs to happen to close the gaps." rows={3} />
      <div className="form-grid">
        <TextField label="Review date" type="date" value={form.reviewDate} onChange={(value) => setForm({ ...form, reviewDate: value })} error={errors['reviewDate']} hint="Defaults to today." />
        {canSetNextReview ? <TextField label="Next review date" type="date" value={form.nextReviewDate} onChange={(value) => setForm({ ...form, nextReviewDate: value })} error={errors['nextReviewDate']} hint="Left empty, it follows how often the requirement is reviewed." /> : null}
        <TextField label="Period covered" value={form.reviewPeriod} onChange={(value) => setForm({ ...form, reviewPeriod: value })} placeholder="e.g. November 2026" />
        <SelectField label="Risk you see now" value={form.riskAssessment} onChange={(value) => setForm({ ...form, riskAssessment: value })} placeholder="No change" options={RISK_LEVEL_OPTIONS} />
      </div>
      <div className="field">
        <span className="label">Evidence to attach{needsEvidence ? ' *' : ''}</span>
        {evidence.length ? (
          <div className="checks">
            {evidence.map((item) => (
              <CheckboxField key={item.id} label={`${item.title} (${formatFileSize(item.sizeBytes)})`} checked={form.evidenceIds.includes(item.id)} onChange={(checked) => setForm({ ...form, evidenceIds: checked ? [...form.evidenceIds, item.id] : form.evidenceIds.filter((id) => id !== item.id) })} />
            ))}
          </div>
        ) : (
          <span className="hint">Upload files on the requirement page first, then come back to attach them.</span>
        )}
        {errors['evidence'] ? <span className="error" role="alert">{errors['evidence']}</span> : null}
      </div>
    </SideSlider>
  );
}

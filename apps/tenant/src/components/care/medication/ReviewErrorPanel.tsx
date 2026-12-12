'use client';

import { useState } from 'react';
import { MEDICATION_ERROR_KIND_LABELS } from '@growthplug-care/shared-types';
import { SideSlider, TextAreaField, formatDateTime, toast } from '@growthplug-care/shared-ui';
import type { ReviewErrorPanelProps } from '../../../interfaces/medication-oversight.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** A senior reads a reported error and records what was decided. */
export function ReviewErrorPanel({ report, onClose, onSaved }: ReviewErrorPanelProps) {
  const [reviewNote, setReviewNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.careMedication.reviewError(report.id, { reviewNote });
      toast('Review recorded.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Review a medicine error" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !reviewNote.trim()}>{busy ? 'Saving…' : 'Record review'}</button></>}>
      <p style={{ marginTop: 0 }}><strong>{MEDICATION_ERROR_KIND_LABELS[report.kind]}</strong>{report.residentName ? ` · ${report.residentName}` : ''}{report.medicationName ? ` · ${report.medicationName}` : ''}<br />{formatDateTime(report.occurredAt)} · reported by {report.reportedByName}</p>
      <p>{report.description}</p>
      {report.actionTaken ? <p className="muted small-text">Done about it: {report.actionTaken}</p> : null}
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <TextAreaField label="What was decided, and what will change" value={reviewNote} onChange={setReviewNote} rows={4} required />
    </SideSlider>
  );
}

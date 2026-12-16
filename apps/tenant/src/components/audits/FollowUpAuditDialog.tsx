'use client';

import { useState } from 'react';
import { ModalDialog, SelectField, TextField, toast } from '@growthplug-care/shared-ui';
import { AUDIT_FREQUENCY_OPTIONS } from '../../constants/audits';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

const today = () => new Date().toISOString().slice(0, 10);

interface FollowUpAuditDialogProps {
  auditId: string;
  /** A failed audit is retaken; a passed one has its next round scheduled. */
  mode: 'retake' | 'next';
  onClose: () => void;
  /** Receives the id of the audit that was scheduled. */
  onScheduled: (newAuditId: string) => void;
}

/** Schedules a retake of a failed audit, or the next round of a passed one, once or on a repeat. */
export function FollowUpAuditDialog({ auditId, mode, onClose, onScheduled }: FollowUpAuditDialogProps) {
  const [form, setForm] = useState({ scheduledDate: today(), dueDate: today(), frequency: 'AD_HOC' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (form.dueDate < form.scheduledDate) return setError('The due date cannot be before the start date.');
    setBusy(true);
    try {
      const created = await (mode === 'retake' ? services.audits.retake(auditId, form) : services.audits.scheduleNext(auditId, form));
      toast(mode === 'retake' ? 'Retake scheduled.' : 'Next audit scheduled.');
      onScheduled(created.id);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog open title={mode === 'retake' ? 'Retake this audit' : 'Schedule the next audit'} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? 'Scheduling…' : 'Schedule'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <p className="muted small-text" style={{ marginTop: 0 }}>{mode === 'retake' ? 'A new audit is created with the same questions, home and auditor.' : 'A new audit is created from the same template, home and auditor.'}</p>
      <div className="form-grid">
        <TextField label="Starts on" type="date" value={form.scheduledDate} onChange={set('scheduledDate')} required />
        <TextField label="Due by" type="date" value={form.dueDate} onChange={set('dueDate')} required />
      </div>
      <SelectField label="Repeats" value={form.frequency} onChange={set('frequency')} options={AUDIT_FREQUENCY_OPTIONS} hint="One-off, or repeating once each audit is approved." />
    </ModalDialog>
  );
}

'use client';

import { useState } from 'react';
import type { EvidenceRegisterRow } from '@growthplug-care/shared-types';
import { SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EVIDENCE_DESCRIPTION_MAX_CHARACTERS } from '../../constants/cqc-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface EditEvidencePanelProps {
  evidence: EvidenceRegisterRow;
  onClose: () => void;
  onSaved: () => void;
}

const dateOnly = (value: string | null): string => (value ? value.slice(0, 10) : '');

/** Corrects a piece of evidence's name, description and dates without uploading the file again. */
export function EditEvidencePanel({ evidence, onClose, onSaved }: EditEvidencePanelProps) {
  const [form, setForm] = useState({
    title: evidence.title,
    description: evidence.description ?? '',
    evidenceDate: dateOnly(evidence.evidenceDate),
    expiryDate: dateOnly(evidence.expiryDate),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <Key extends keyof typeof form>(key: Key) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (form.title.trim().length < 2) return setError('Give the evidence a name of at least 2 letters.');
    setBusy(true);
    try {
      await services.cqc.updateEvidenceDetails(evidence.id, {
        title: form.title.trim(),
        description: form.description.trim(),
        ...(form.evidenceDate ? { evidenceDate: form.evidenceDate } : {}),
        ...(form.expiryDate ? { expiryDate: form.expiryDate } : {}),
      });
      toast('Evidence updated.');
      onSaved();
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Edit evidence details" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <TextField label="Name" value={form.title} onChange={set('title')} required />
      <TextAreaField label="Description" value={form.description} onChange={set('description')} rows={4} maxLength={EVIDENCE_DESCRIPTION_MAX_CHARACTERS} />
      <div className="form-grid">
        <TextField label="Evidence date" type="date" value={form.evidenceDate} onChange={set('evidenceDate')} />
        <TextField label="Review by" type="date" value={form.expiryDate} onChange={set('expiryDate')} />
      </div>
    </SideSlider>
  );
}

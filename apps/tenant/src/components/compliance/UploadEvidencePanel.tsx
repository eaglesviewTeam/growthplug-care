'use client';

import { useRef, useState } from 'react';
import { SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_FILE_TYPES } from '../../constants/compliance';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';

export function UploadEvidencePanel({ assignmentId, onClose, onUploaded }: { assignmentId: string; onClose: () => void; onUploaded: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [evidenceDate, setEvidenceDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [fileName, setFileName] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const file = fileInput.current?.files?.[0];
    const found = validateFields({ title }, { title: [rules.required('A title')] });
    if (!file) found['file'] = 'Choose a file to upload.';
    setErrors(found);
    if (Object.keys(found).length || !file) return;
    const form = new FormData();
    form.append('title', title);
    form.append('linkedEntityType', 'ComplianceAssignment');
    form.append('linkedEntityId', assignmentId);
    if (evidenceDate) form.append('evidenceDate', evidenceDate);
    if (expiryDate) form.append('expiryDate', expiryDate);
    form.append('file', file);
    setBusy(true);
    try {
      await services.evidence.upload(form);
      toast('File added. Attach it when you submit your review.');
      onUploaded();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Add evidence"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button></>}
    >
      <TextField label="What is this file?" value={title} onChange={setTitle} error={errors['title']} required placeholder="e.g. Fire alarm test log, November" />
      <div className="field">
        <label htmlFor="evidence-file">File *</label>
        <input id="evidence-file" ref={fileInput} type="file" accept={ACCEPTED_FILE_TYPES} onChange={(event) => setFileName(event.target.files?.[0]?.name ?? '')} aria-invalid={!!errors['file']} />
        <span className="hint">PDF, Word, Excel, CSV, text or a photo. Up to 15 MB.{fileName ? ` Chosen: ${fileName}` : ''}</span>
        {errors['file'] ? <span className="error" role="alert">{errors['file']}</span> : null}
      </div>
      <div className="form-grid">
        <TextField label="Date of the evidence" type="date" value={evidenceDate} onChange={setEvidenceDate} />
        <TextField label="Valid until" type="date" value={expiryDate} onChange={setExpiryDate} hint="If it expires" />
      </div>
    </SideSlider>
  );
}

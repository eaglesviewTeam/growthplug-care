'use client';

import { useRef, useState } from 'react';
import type { DocumentDetail } from '@growthplug-care/shared-types';
import { CheckboxField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_DOCUMENT_TYPES, EMPTY_VERSION_FORM } from '../../constants/documents';
import type { NewVersionForm } from '../../interfaces/document.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface NewVersionPanelProps {
  documentId: string;
  currentLabel: string | null;
  onClose: () => void;
  onAdded: (document: DocumentDetail) => void;
}

/** A replacement file. The version people read now stays live until this one is approved and published. */
export function NewVersionPanel({ documentId, currentLabel, onClose, onAdded }: NewVersionPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<NewVersionForm>(EMPTY_VERSION_FORM);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <Key extends keyof NewVersionForm>(key: Key) => (value: NewVersionForm[Key]) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const file = fileInput.current?.files?.[0];
    if (!file) return setError('Choose the new file.');
    const body = new FormData();
    body.append('majorChange', String(form.majorChange));
    if (form.versionLabel.trim()) body.append('versionLabel', form.versionLabel.trim());
    if (form.changeSummary.trim()) body.append('changeSummary', form.changeSummary.trim());
    if (form.effectiveDate) body.append('effectiveDate', form.effectiveDate);
    if (form.reviewDate) body.append('reviewDate', form.reviewDate);
    if (form.expiryDate) body.append('expiryDate', form.expiryDate);
    body.append('file', file);
    setBusy(true);
    try {
      const updated = await services.documents.addVersion(documentId, body);
      toast('New version added as a draft.');
      onAdded(updated);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Add a new version"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Uploading…' : 'Add version'}</button></>}
    >
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <p className="muted" style={{ marginTop: 0 }}>{currentLabel ? `People are reading version ${currentLabel} until the new one is approved and published.` : 'This will be the first version people can read once published.'}</p>
      <div className="field">
        <label htmlFor="version-file">New file *</label>
        <input id="version-file" ref={fileInput} type="file" accept={ACCEPTED_DOCUMENT_TYPES} onChange={(event) => { setFileName(event.target.files?.[0]?.name ?? ''); setError(''); }} />
        <span className="hint">{fileName ? `Chosen: ${fileName}` : 'PDF, Word, Excel, text or a photo. Up to 15 MB.'}</span>
      </div>
      <TextField label="What changed?" value={form.changeSummary} onChange={set('changeSummary')} />
      <CheckboxField label="This is a major change (for example 2.0 instead of 1.1)" checked={form.majorChange} onChange={set('majorChange')} />
      <TextField label="Version label" value={form.versionLabel} onChange={set('versionLabel')} hint="Leave empty to number it automatically" />
      <div className="form-grid">
        <TextField label="Comes into effect" type="date" value={form.effectiveDate} onChange={set('effectiveDate')} />
        <TextField label="Next review" type="date" value={form.reviewDate} onChange={set('reviewDate')} />
      </div>
      <TextField label="Expires on" type="date" value={form.expiryDate} onChange={set('expiryDate')} />
    </SideSlider>
  );
}

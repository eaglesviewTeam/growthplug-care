'use client';

import { useEffect, useState } from 'react';
import type { LinkableRecord } from '@growthplug-care/shared-types';
import { CheckboxField, ModalDialog, MultiSelectField, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_OPTIONS } from '../../constants/cqc';
import { EVIDENCE_ADD_MODE_OPTIONS, EVIDENCE_SOURCE_OPTIONS } from '../../constants/cqc-ui';
import type { AddEvidenceDialogProps, EvidenceUploadForm } from '../../interfaces/evidence.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { EvidenceSupportFields, NO_SUPPORT, supportToLinks, type EvidenceSupport } from './EvidenceSupportFields';

const blank = (careHomeId: string): EvidenceUploadForm => ({ title: '', category: '', careHomeIds: careHomeId ? [careHomeId] : [], allHomes: false, source: 'Upload', domains: [], evidenceDate: '', expiryDate: '', description: '' });

/** Uploads a document, or brings in a record from elsewhere, as evidence. One upload can be filed against several care homes. */
export function AddEvidenceDialog({ open, defaultCareHomeId, onClose, onAdded }: AddEvidenceDialogProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const [mode, setMode] = useState<'upload' | 'record'>('upload');
  const [form, setForm] = useState<EvidenceUploadForm>(() => blank(defaultCareHomeId));
  const [file, setFile] = useState<File | null>(null);
  const [support, setSupport] = useState<EvidenceSupport>(NO_SUPPORT);
  const [records, setRecords] = useState<LinkableRecord[]>([]);
  const [recordKey, setRecordKey] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(blank(defaultCareHomeId)); setFile(null); setSupport(NO_SUPPORT); setRecordKey(''); setMode('upload');
  }, [open, defaultCareHomeId]);
  useEffect(() => { if (open && mode === 'record') services.cqc.linkableRecords().then(setRecords).catch(() => undefined); }, [open, mode]);

  async function add() {
    setBusy(true);
    try {
      const links = supportToLinks(support);
      if (mode === 'record') {
        const record = records.find((entry) => `${entry.recordType}:${entry.recordId}` === recordKey);
        if (!record) throw new Error('Choose the record to use as evidence.');
        await services.cqc.evidenceFromRecord({ recordType: record.recordType, recordId: record.recordId, domains: form.domains, links });
      } else {
        if (!file) throw new Error('Choose a file to upload.');
        if (form.title.trim().length < 2) throw new Error('Give the evidence a title.');
        const homeIds = form.allHomes ? homes.map((home) => home.id) : form.careHomeIds;
        const body = new FormData();
        body.append('file', file);
        const fields = {
          title: form.title.trim(), category: form.category.trim(), careHomeId: homeIds[0] ?? '', careHomeIds: homeIds.slice(1).join(','), source: form.source,
          domains: form.domains.join(','), evidenceDate: form.evidenceDate, expiryDate: form.expiryDate, description: form.description.trim(),
        };
        for (const [key, value] of Object.entries(fields)) if (value) body.append(key, value);
        const created = await services.evidence.upload(body);
        if (links.length) await services.cqc.addEvidenceLinks(created.id, links);
      }
      toast('Evidence added.');
      onAdded();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const recordOptions = records.filter((entry) => !entry.alreadyEvidence).map((entry) => ({ value: `${entry.recordType}:${entry.recordId}`, label: `${entry.reference} · ${entry.title} (${entry.source})` }));
  return (
    <ModalDialog wide open={open} title="Add evidence" onClose={() => !busy && onClose()} footer={<><button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={add} disabled={busy}>{busy ? 'Adding…' : 'Add evidence'}</button></>}>
      <SelectField label="Where is it from?" value={mode} onChange={(value) => setMode(value as 'upload' | 'record')} options={EVIDENCE_ADD_MODE_OPTIONS} />
      {mode === 'upload' ? (
        <>
          <div className="field"><label htmlFor="evidence-file">Document *</label><input id="evidence-file" type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></div>
          <TextField label="Evidence title" value={form.title} onChange={(title) => setForm((current) => ({ ...current, title }))} required />
          <div className="form-grid">
            <TextField label="Evidence type" value={form.category} onChange={(category) => setForm((current) => ({ ...current, category }))} placeholder="e.g. Training records" />
            <SelectField label="Evidence source" value={form.source} onChange={(source) => setForm((current) => ({ ...current, source }))} options={EVIDENCE_SOURCE_OPTIONS} />
            <TextField label="Date created" type="date" value={form.evidenceDate} onChange={(evidenceDate) => setForm((current) => ({ ...current, evidenceDate }))} />
            <TextField label="Review or expiry date" type="date" value={form.expiryDate} onChange={(expiryDate) => setForm((current) => ({ ...current, expiryDate }))} />
          </div>
          {form.allHomes ? null : <MultiSelectField label="Care homes" options={homes.map((home) => ({ value: home.id, label: home.name }))} value={form.careHomeIds} onChange={(careHomeIds) => setForm((current) => ({ ...current, careHomeIds }))} placeholder="Organisation-wide" hint="Choose several to file the same document against each of them. Leave empty for organisation-wide evidence." />}
          {homes.length > 1 ? <CheckboxField label={`All care homes (${homes.length})`} checked={form.allHomes} onChange={(allHomes) => setForm((current) => ({ ...current, allHomes }))} /> : null}
          <TextAreaField label="Description" value={form.description} onChange={(description) => setForm((current) => ({ ...current, description }))} rows={2} />
        </>
      ) : (
        <SelectField label="Record" value={recordKey} onChange={setRecordKey} placeholder={recordOptions.length ? 'Choose…' : 'Nothing to bring in'} options={recordOptions} hint="Approved audits, published policies, closed incidents, resolved complaints and training courses that are not in the register yet." required />
      )}
      <MultiSelectField label="Related key questions" options={CQC_DOMAIN_OPTIONS} value={form.domains} onChange={(domains) => setForm((current) => ({ ...current, domains }))} placeholder="Select key questions" />
      <EvidenceSupportFields value={support} onChange={setSupport} />
      <p className="muted small-text">New evidence starts as pending. Someone other than you verifies it before it counts towards an inspection.</p>
    </ModalDialog>
  );
}

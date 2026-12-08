'use client';

import { useState } from 'react';
import { CQC_DOMAINS, type InspectionOutcomeView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_LABELS, CQC_RATING_OPTIONS } from '../../constants/cqc';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

/** Records the published result of an official inspection, such as a CQC visit, with a rating for each key question. */
export function RecordOutcomePanel({ onClose, onSaved }: { onClose: () => void; onSaved: (outcome: InspectionOutcomeView) => void }) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHome = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState({ careHomeId: contextHome || (homes.length === 1 ? homes[0].id : ''), inspectorBody: 'CQC', inspectedAt: '', publishedAt: '', overallRating: '', summary: '', reportUrl: '' });
  const [domainRatings, setDomainRatings] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (!form.careHomeId || !form.inspectedAt || !form.overallRating) return setError('Give the home, the inspection date and the overall rating.');
    if (form.reportUrl && !form.reportUrl.startsWith('https://')) return setError('The report link must start with https://');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { ...form, domainRatings };
      for (const key of Object.keys(payload)) if (payload[key] === '') delete payload[key];
      const saved = await services.cqc.recordOutcome(payload);
      toast('Inspection outcome recorded.');
      onSaved(saved);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Record an inspection outcome" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="form-grid">
        <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose…" required />
        <TextField label="Inspected by" value={form.inspectorBody} onChange={set('inspectorBody')} required />
        <TextField label="Inspected on" type="date" value={form.inspectedAt} onChange={set('inspectedAt')} required />
        <TextField label="Report published on" type="date" value={form.publishedAt} onChange={set('publishedAt')} />
        <SelectField label="Overall rating" value={form.overallRating} onChange={set('overallRating')} options={CQC_RATING_OPTIONS} placeholder="Choose…" required />
      </div>
      <h3>Rating for each key question</h3>
      <div className="form-grid">
        {CQC_DOMAINS.map((domain) => <SelectField key={domain} label={CQC_DOMAIN_LABELS[domain]} value={domainRatings[domain] ?? ''} onChange={(value) => setDomainRatings((current) => ({ ...current, [domain]: value }))} options={CQC_RATING_OPTIONS} placeholder="Not given" />)}
      </div>
      <TextAreaField label="Summary" value={form.summary} onChange={set('summary')} rows={3} />
      <TextField label="Link to the report" value={form.reportUrl} onChange={set('reportUrl')} placeholder="https://" />
    </SideSlider>
  );
}

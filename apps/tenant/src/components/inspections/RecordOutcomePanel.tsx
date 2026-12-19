'use client';

import { useState } from 'react';
import { CQC_DOMAINS, type InspectionOutcomeView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_LABELS, CQC_RATING_OPTIONS } from '../../constants/cqc';
import { EMPTY_STAGED_ATTACHMENTS, type StagedAttachments } from '../../interfaces/attachments.interface';
import { services } from '../../lib/api';
import { commitStagedAttachments } from '../../lib/staged-attachments';
import { FIX_FIELDS_MESSAGE, useFieldErrors } from '../../lib/useFieldErrors';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { AttachmentsPanel } from '../attachments/AttachmentsPanel';
import { StagedAttachmentsField } from '../attachments/StagedAttachmentsField';
import { AiDraftButton } from '../actions/AiDraftButton';

/**
 * Records the published result of an official inspection, such as a CQC visit, with a rating for each key question, or
 * edits one already recorded. The report can be uploaded or connected from Evidence Management while recording.
 */
export function RecordOutcomePanel({ outcome, onClose, onSaved }: { outcome?: InspectionOutcomeView; onClose: () => void; onSaved: (outcome: InspectionOutcomeView) => void }) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHome = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState({ careHomeId: outcome?.careHomeId ?? (contextHome || (homes.length === 1 ? homes[0].id : '')), inspectorBody: outcome?.inspectorBody ?? 'CQC', inspectedAt: outcome?.inspectedAt.slice(0, 10) ?? '', publishedAt: outcome?.publishedAt?.slice(0, 10) ?? '', overallRating: outcome?.overallRating ?? '', summary: outcome?.summary ?? '', reportUrl: outcome?.reportUrl ?? '' });
  const [domainRatings, setDomainRatings] = useState<Record<string, string>>({ ...(outcome?.domainRatings ?? {}) });
  const [staged, setStaged] = useState<StagedAttachments>(EMPTY_STAGED_ATTACHMENTS);
  const [error, setError] = useState('');
  const fieldErrors = useFieldErrors();
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => { fieldErrors.clear(key); setForm((current) => ({ ...current, [key]: value })); };

  async function save() {
    const valid = fieldErrors.check({
      careHomeId: !form.careHomeId && 'Choose the care home.',
      inspectorBody: !form.inspectorBody.trim() && 'Say who carried out the inspection.',
      inspectedAt: !form.inspectedAt && 'Give the inspection date.',
      overallRating: !form.overallRating && 'Choose the overall rating.',
      reportUrl: !!form.reportUrl && !form.reportUrl.startsWith('https://') && 'The report link must start with https://',
    });
    if (!valid) return setError(FIX_FIELDS_MESSAGE);
    setError('');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { ...form, domainRatings };
      for (const key of Object.keys(payload)) if (payload[key] === '') delete payload[key];
      if (outcome) delete payload['careHomeId'];
      const saved = outcome ? await services.cqc.editOutcome(outcome.id, payload) : await services.cqc.recordOutcome(payload);
      const failed = outcome ? 0 : await commitStagedAttachments({ entityType: 'InspectionOutcome', entityId: saved.id }, saved.careHomeId, staged);
      toast(failed ? `Outcome recorded, but ${failed} attachment${failed === 1 ? '' : 's'} could not be saved. Add them from the outcome.` : outcome ? 'Inspection outcome updated.' : 'Inspection outcome recorded.', failed ? 'error' : undefined);
      onSaved(saved);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={outcome ? `Edit ${outcome.reference}` : 'Record an inspection outcome'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="form-grid">
        <SelectField label="Care home" disabled={!!outcome} value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose…" error={fieldErrors.errors['careHomeId']} required />
        <TextField label="Inspected by" value={form.inspectorBody} onChange={set('inspectorBody')} error={fieldErrors.errors['inspectorBody']} required />
        <TextField label="Inspected on" type="date" value={form.inspectedAt} onChange={set('inspectedAt')} error={fieldErrors.errors['inspectedAt']} required />
        <TextField label="Report published on" type="date" value={form.publishedAt} onChange={set('publishedAt')} />
        <SelectField label="Overall rating" value={form.overallRating} onChange={set('overallRating')} options={CQC_RATING_OPTIONS} placeholder="Choose…" error={fieldErrors.errors['overallRating']} required />
      </div>
      <h3>Rating for each key question</h3>
      <div className="form-grid">
        {CQC_DOMAINS.map((domain) => <SelectField key={domain} label={CQC_DOMAIN_LABELS[domain]} value={domainRatings[domain] ?? ''} onChange={(value) => setDomainRatings((current) => ({ ...current, [domain]: value }))} options={CQC_RATING_OPTIONS} placeholder="Not given" />)}
      </div>
      <TextAreaField label="Summary" value={form.summary} onChange={set('summary')} rows={3} />
      <AiDraftButton purpose="INSPECTION_SUMMARY" title="Inspection outcome summary" existing={form.summary} onDraft={set('summary')} />
      <TextField label="Link to the report" value={form.reportUrl} onChange={set('reportUrl')} placeholder="https://" error={fieldErrors.errors['reportUrl']} />
      {outcome ? <AttachmentsPanel entityType="InspectionOutcome" entityId={outcome.id} careHomeId={outcome.careHomeId} title="Report and evidence" canEdit /> : <StagedAttachmentsField label="Report and supporting files" value={staged} onChange={setStaged} careHomeId={form.careHomeId || undefined} />}
    </SideSlider>
  );
}

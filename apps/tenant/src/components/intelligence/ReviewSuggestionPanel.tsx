'use client';

import { useState } from 'react';
import { EVIDENCE_CATEGORIES, type EvidenceClassificationView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { confidenceLabel } from '../../constants/intelligence';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface ReviewSuggestionPanelProps {
  suggestion: EvidenceClassificationView;
  onClose: () => void;
  onDone: () => void;
}

/** Shows what was suggested and lets the person change it before anything is applied to the evidence. */
export function ReviewSuggestionPanel({ suggestion, onClose, onDone }: ReviewSuggestionPanelProps) {
  const categories = [...new Set([suggestion.suggestedCategory, suggestion.currentCategory, ...EVIDENCE_CATEGORIES].filter((value): value is string => !!value))];
  const [category, setCategory] = useState(suggestion.suggestedCategory ?? '');
  const [title, setTitle] = useState(suggestion.suggestedTitle ?? suggestion.evidenceTitle);
  const [link, setLink] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      toast(done);
      onDone();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Review this suggestion"
      open
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn danger" disabled={busy} onClick={() => run(() => services.intelligence.evidence.reject(suggestion.id), 'Suggestion rejected.')}>Reject</button>
          <button type="button" className="btn primary" disabled={busy || title.trim().length < 2} onClick={() => run(() => services.intelligence.evidence.accept(suggestion.id, { category, title: title.trim(), linkRequirement: link }), 'Suggestion applied.')}>{busy ? 'Saving…' : 'Apply to the evidence'}</button>
        </>
      }
    >
      <p className="cell-sub">File: {suggestion.fileName}{suggestion.careHomeName ? ` · ${suggestion.careHomeName}` : ''}</p>
      <p className="cell-sub">Confidence: {confidenceLabel(suggestion.confidence)} ({Math.round(suggestion.confidence * 100)}%) · {suggestion.provider === 'rules' ? 'worked out from the file name and wording' : 'checked by AI'}</p>
      <SelectField label="Category" value={category} onChange={setCategory} options={categories.map((value) => ({ value, label: value }))} />
      <TextField label="Title" value={title} onChange={setTitle} maxLength={160} />
      {suggestion.suggestedRequirementId ? (
        <CheckboxField label={`Also link it to ${suggestion.suggestedRequirementReference}: ${suggestion.suggestedRequirementTitle}`} checked={link} onChange={setLink} disabled={!suggestion.careHomeId} />
      ) : <p className="cell-sub">No matching requirement was found.</p>}
      {link && !suggestion.careHomeId ? <p className="cell-sub">Only evidence for a care home can be linked.</p> : null}
    </SideSlider>
  );
}

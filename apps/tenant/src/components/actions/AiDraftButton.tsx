'use client';

import { useState } from 'react';
import { AI_DRAFT_PURPOSE_LABELS, type AiDraftPurpose } from '@growthplug-care/shared-types';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { useAiEnabled } from '../../lib/useAiEnabled';
import { useOrganisationPermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

interface AiDraftButtonProps {
  purpose: AiDraftPurpose;
  title: string;
  /** What is already written in the field, so the draft builds on it. */
  existing: string;
  onDraft: (text: string) => void;
  /** Only organisation administrators see it. Used where staff create forms and documents. */
  adminOnly?: boolean;
}

/**
 * Fills a field with a first draft written by AI. The person can describe what they want, or leave it empty
 * and have it written fresh from the title. It shows only when AI is switched on, and the person edits what it wrote.
 */
export function AiDraftButton({ purpose, title, existing, onDraft, adminOnly = false }: AiDraftButtonProps) {
  const enabled = useAiEnabled();
  const isAdministrator = useOrganisationPermission('user:create');
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  if (!enabled || (adminOnly && !isAdministrator)) return null;

  const subject = title.trim() || instruction.trim().slice(0, 200);

  async function draft() {
    setBusy(true);
    try {
      const result = await services.intelligence.draft({
        purpose,
        title: subject,
        details: existing.trim() || undefined,
        instruction: instruction.trim() || undefined,
      });
      onDraft(result.text);
      setOpen(false);
      setInstruction('');
      toast('Draft added. Read it and change anything that is not right.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const label = AI_DRAFT_PURPOSE_LABELS[purpose];

  return (
    <div style={{ marginTop: '-.5rem', marginBottom: '.6rem' }}>
      {open ? (
        <div className="card">
          <TextAreaField
            label={`What should the ${label} say? (optional)`}
            value={instruction}
            onChange={setInstruction}
            rows={2}
            hint="Describe it in your own words, or leave this empty and we will write it fresh."
          />
          <div className="row">
            <button type="button" className="btn small primary" disabled={busy || subject.length < 3} onClick={draft}
              title={subject.length < 3 ? 'Fill in the title above, or describe what you want' : undefined}>
              {busy ? 'Drafting…' : instruction.trim() ? '✨ Write it from this' : '✨ Write it fresh'}
            </button>
            <button type="button" className="btn small" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn small" onClick={() => setOpen(true)}>✨ Draft the {label} with AI</button>
      )}
    </div>
  );
}

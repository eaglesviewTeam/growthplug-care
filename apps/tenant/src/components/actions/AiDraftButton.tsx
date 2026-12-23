'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles } from 'lucide-react';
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
  const marker = useRef<HTMLSpanElement>(null);
  // The field this button belongs to is the one written just above it. The chip is placed in that field's label row.
  const [host, setHost] = useState<HTMLElement | null | undefined>(undefined);
  useLayoutEffect(() => {
    const field = marker.current?.previousElementSibling;
    const found = field instanceof HTMLElement && field.classList.contains('field') ? field : null;
    found?.classList.add('has-ai-draft');
    setHost(found);
    return () => found?.classList.remove('has-ai-draft');
  }, [enabled, isAdministrator]);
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

  const chip = (
    <button type="button" className={host ? 'ai-draft-chip' : 'btn small'} onClick={() => setOpen(true)} aria-label={`Draft the ${label} with AI`}>
      <Sparkles size={14} aria-hidden="true" /> <span>Draft with AI</span>
    </button>
  );

  return (
    <>
      <span ref={marker} hidden />
      {host && !open ? createPortal(chip, host) : null}
      {open ? (
        <div className="card ai-draft-card" style={{ marginBottom: '.9rem' }}>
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
              <Sparkles size={14} aria-hidden="true" /> {busy ? 'Drafting…' : instruction.trim() ? 'Write it from this' : 'Write it fresh'}
            </button>
            <button type="button" className="btn small" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      ) : host === null ? chip : null}
    </>
  );
}

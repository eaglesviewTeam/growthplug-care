'use client';

import { useState } from 'react';
import { AI_DRAFT_PURPOSE_LABELS, type AiDraftPurpose } from '@growthplug-care/shared-types';
import { toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { useAiEnabled } from '../../lib/useAiEnabled';
import { messageOf } from '../../lib/validation';

interface AiDraftButtonProps {
  purpose: AiDraftPurpose;
  title: string;
  /** What is already written in the field, so the draft builds on it. */
  existing: string;
  onDraft: (text: string) => void;
}

/** Fills a field with a first draft written by AI. It shows only when AI is switched on, and the person edits what it wrote. */
export function AiDraftButton({ purpose, title, existing, onDraft }: AiDraftButtonProps) {
  const enabled = useAiEnabled();
  const [busy, setBusy] = useState(false);
  if (!enabled) return null;

  async function draft() {
    setBusy(true);
    try {
      const result = await services.intelligence.draft({ purpose, title: title.trim(), details: existing.trim() || undefined });
      onDraft(result.text);
      toast('Draft added. Read it and change anything that is not right.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: '-.5rem', marginBottom: '.6rem' }}>
      <button type="button" className="btn small" disabled={busy || title.trim().length < 3} onClick={draft} title={title.trim().length < 3 ? 'Say what needs to be put right first' : undefined}>
        {busy ? 'Drafting…' : `✨ Draft the ${AI_DRAFT_PURPOSE_LABELS[purpose]} with AI`}
      </button>
    </div>
  );
}

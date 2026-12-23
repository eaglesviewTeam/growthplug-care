'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles } from 'lucide-react';
import { AI_DRAFT_PURPOSE_LABELS, type AiDraftPurpose } from '@growthplug-care/shared-types';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import { AI_HINT_HEIGHT_PIXELS } from '../../constants/ai-draft';
import { services } from '../../lib/api';
import { useAiEnabled } from '../../lib/useAiEnabled';
import { useOrganisationPermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

interface AiDraftButtonProps {
  purpose: AiDraftPurpose;
  /** What it is about. A function is read only when the person asks for a draft. */
  title: string | (() => string);
  /** What is already written in the field, so the draft builds on it. */
  existing: string;
  onDraft: (text: string) => void;
  /** Only organisation administrators see it. Used where staff create forms and documents. */
  adminOnly?: boolean;
  /** Use for the GENERAL purpose: the name of the box, sent so the draft suits it. */
  fieldLabel?: string;
  /** The id of the writing box this belongs to, when this sits inside the box's own field instead of just after it. */
  hostId?: string;
}

/**
 * Fills a field with a first draft written by AI. The person can describe what they want, or leave it empty
 * and have it written fresh from the title. It shows only when AI is switched on, and the person edits what it wrote.
 */
export function AiDraftButton({ purpose, title, existing, onDraft, adminOnly = false, fieldLabel, hostId }: AiDraftButtonProps) {
  const enabled = useAiEnabled();
  const isAdministrator = useOrganisationPermission('user:create');
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const marker = useRef<HTMLSpanElement>(null);
  const [hintTop, setHintTop] = useState<number | null>(null);
  // The field this button belongs to is the one written just above it. The chip is placed in that field's label row.
  const [host, setHost] = useState<HTMLElement | null | undefined>(undefined);
  useLayoutEffect(() => {
    const field = hostId ? document.getElementById(hostId)?.closest('.field') : marker.current?.previousElementSibling;
    const found = field instanceof HTMLElement && field.classList.contains('field') ? field : null;
    found?.classList.add('has-ai-draft');
    // A box with its own, specific draft button is marked so the general one leaves it alone.
    if (!hostId && found) found.dataset.aiDraftSpecific = 'true';
    setHost(found);
    return () => { found?.classList.remove('has-ai-draft'); if (!hostId && found) delete found.dataset.aiDraftSpecific; };
  }, [enabled, isAdministrator, hostId]);
  // The empty-field hint sits inside the box, at its bottom left, and follows the box if the person resizes it.
  useLayoutEffect(() => {
    const box = host?.querySelector('textarea');
    if (!box) { setHintTop(null); return; }
    const place = () => setHintTop(box.offsetTop + box.offsetHeight - AI_HINT_HEIGHT_PIXELS);
    place();
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
  }, [host]);
  if (!enabled || (adminOnly && !isAdministrator)) return null;

  const resolvedTitle = typeof title === 'function' ? (typeof document === 'undefined' ? '' : title()) : title;
  const subject = resolvedTitle.trim() || instruction.trim().slice(0, 200);

  /** One tap writes it fresh from the title. With no title yet, the card opens so the person can say what they want. */
  function quickDraft() {
    if (subject.length < 3) { setOpen(true); return; }
    void draft();
  }

  async function draft() {
    setBusy(true);
    try {
      const result = await services.intelligence.draft({
        purpose,
        title: subject,
        details: existing.trim() || undefined,
        instruction: instruction.trim() || undefined,
        fieldLabel,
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

  const label = fieldLabel?.trim().toLowerCase() || AI_DRAFT_PURPOSE_LABELS[purpose];
  const empty = existing.trim().length === 0;

  const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();

  // Nothing shows until the person is in the box. Then a small bar sits inside it. If there is no box to put it in, a plain button is used.
  const chip = (
    <span className="ai-draft-inline">
      <button type="button" className="ai-draft-go" disabled={busy} onClick={quickDraft}>
        <Sparkles size={14} aria-hidden="true" /> <span>{busy ? 'Drafting…' : 'Draft with AI'}</span>
      </button>
      <button type="button" className="ai-draft-more" disabled={busy} onClick={() => setOpen(true)}>Add instructions</button>
    </span>
  );

  return (
    <>
      <span ref={marker} hidden />
      {host && !open && hintTop !== null
        ? createPortal(
          <span className="ai-draft-hint" style={{ top: hintTop }}>
            <button type="button" className="ai-draft-go" disabled={busy} onMouseDown={keepFocus} onClick={quickDraft}>
              <Sparkles size={13} aria-hidden="true" /> {busy ? 'Drafting…' : empty ? 'Draft with AI' : 'Redraft with AI'}
            </button>
            <button type="button" className="ai-draft-more" disabled={busy} onMouseDown={keepFocus} onClick={() => setOpen(true)}>Add instructions</button>
          </span>, host)
        : null}
      {open ? (
        <div className="card ai-draft-card" style={{ marginBottom: '.9rem' }}>
          <TextAreaField
            label={`What should the ${label} say? (optional)`}
            value={instruction}
            onChange={setInstruction}
            rows={2}
            noAssist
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

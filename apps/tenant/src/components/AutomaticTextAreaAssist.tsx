import { useEffect, useState } from 'react';
import { AiDraftButton } from './actions/AiDraftButton';
import { AI_CONTEXT_TITLE_MAX_CHARACTERS } from '../constants/ai-draft';

interface AutomaticTextAreaAssistProps { label: string; value: string; onChange: (value: string) => void; fieldId: string }

/** The first single-line box filled in around this one, such as the title of the form. It tells the draft what the writing is about. */
function titleAround(fieldId: string): string {
  const container = document.getElementById(fieldId)?.closest('[role="dialog"], form, main');
  const boxes = Array.from(container?.querySelectorAll<HTMLInputElement>('input[type="text"], input:not([type])') ?? []);
  return (boxes.find((box) => box.value.trim().length >= 3)?.value ?? '').trim().slice(0, AI_CONTEXT_TITLE_MAX_CHARACTERS);
}

/**
 * Gives every writing box in the app a "Draft with AI" bar while the person is in it, so the boxes do not each need wiring.
 * Boxes that already have a specific draft button keep that one.
 */
export function AutomaticTextAreaAssist({ label, value, onChange, fieldId }: AutomaticTextAreaAssistProps) {
  const [specific, setSpecific] = useState(true);
  useEffect(() => {
    // Runs after every draft button has marked its own box.
    setSpecific(document.getElementById(fieldId)?.closest('.field')?.hasAttribute('data-ai-draft-specific') ?? true);
  }, [fieldId]);
  if (specific) return null;
  return <AiDraftButton purpose="GENERAL" fieldLabel={label} hostId={fieldId} title={() => titleAround(fieldId)} existing={value} onDraft={onChange} />;
}

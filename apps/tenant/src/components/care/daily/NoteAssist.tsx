'use client';

import { CARE_NOTE_MAXIMUM_LENGTH } from '@growthplug-care/shared-types';
import { useEffect, useState } from 'react';
import type { NoteAssistProps } from '../../../interfaces/care-daily.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** Offers a tidier wording of a rough note. The carer's own text only changes if they accept it. */
export function NoteAssist({ text, residentId, maximumLength = CARE_NOTE_MAXIMUM_LENGTH, onAccept }: NoteAssistProps) {
  const [enabled, setEnabled] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.careNotes.assistant().then((status) => setEnabled(status.enabled)).catch(() => setEnabled(false));
  }, []);

  useEffect(() => {
    setSuggestion('');
    setError('');
  }, [text, residentId]);

  if (!enabled) return null;

  async function ask() {
    setBusy(true);
    setError('');
    try {
      setSuggestion((await services.careNotes.rewrite(text, residentId)).text);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <button type="button" className="btn" onClick={ask} disabled={busy || text.trim().length < 3}>{busy ? 'Working…' : 'Tidy up my wording'}</button>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {suggestion ? (
        <div className="card" aria-live="polite">
          <p className="muted small-text" style={{ marginTop: 0 }}>Suggested wording. Check every detail before you use it.</p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{suggestion}</p>
          {suggestion.length > maximumLength ? <p className="muted small-text">This is too long for this box.</p> : null}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn primary" disabled={suggestion.length > maximumLength} onClick={() => onAccept(suggestion)}>Use this wording</button>
            <button type="button" className="btn" onClick={() => setSuggestion('')}>Keep mine</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

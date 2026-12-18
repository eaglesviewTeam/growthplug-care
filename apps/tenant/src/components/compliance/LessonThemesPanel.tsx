'use client';

import { useState } from 'react';
import type { LessonThemesResult } from '@growthplug-care/shared-types';
import { toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { useAiEnabled } from '../../lib/useAiEnabled';
import { messageOf } from '../../lib/validation';

/** AI reads the lessons the person can see and names what keeps coming up. Nothing is saved. */
export function LessonThemesPanel({ onOpenLesson }: { onOpenLesson: (reference: string) => void }) {
  const enabled = useAiEnabled();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LessonThemesResult | null>(null);
  if (!enabled) return null;

  async function find() {
    setBusy(true);
    try {
      setResult(await services.lessons.themes());
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div className="row between" style={{ flexWrap: 'wrap' }}>
        <div><h3 style={{ margin: 0 }}>Themes and trends</h3><p className="muted small-text" style={{ margin: 0 }}>AI reads your newest lessons and shows what keeps coming up.</p></div>
        <button type="button" className="btn small" onClick={find} disabled={busy}>{busy ? 'Reading…' : result ? '✨ Look again' : '✨ Find themes with AI'}</button>
      </div>
      {result ? (
        <div style={{ marginTop: '1rem' }}>
          {!result.themes.length ? <p className="muted">No theme appears in more than one lesson yet.</p> : (
            <ul className="timeline">
              {result.themes.map((theme) => (
                <li key={theme.title}>
                  <div>
                    <strong>{theme.title}</strong>
                    <div>{theme.summary}</div>
                    <div className="cell-sub">Suggestion: {theme.suggestion}</div>
                    <div className="row" style={{ gap: '.3rem', flexWrap: 'wrap', marginTop: '.3rem' }}>
                      {theme.lessonReferences.map((reference) => <button key={reference} type="button" className="btn small" onClick={() => onOpenLesson(reference)}>{reference}</button>)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {result.trends.length ? <><strong>Trends</strong><ul>{result.trends.map((trend) => <li key={trend}>{trend}</li>)}</ul></> : null}
          <p className="muted small-text" style={{ marginBottom: 0 }}>Read {result.lessonsRead} lessons. {result.notice}</p>
        </div>
      ) : null}
    </div>
  );
}

'use client';

import type { ChecklistLineForm } from '../../interfaces/housekeeping.interface';

interface ChecklistEditorProps {
  lines: ChecklistLineForm[];
  onChange: (lines: ChecklistLineForm[]) => void;
  error?: string;
}

/** The lines of a checklist, one per row. A critical line fails the whole check if it fails. */
export function ChecklistEditor({ lines, onChange, error }: ChecklistEditorProps) {
  const update = (index: number, patch: Partial<ChecklistLineForm>) => onChange(lines.map((line, position) => (position === index ? { ...line, ...patch } : line)));
  return (
    <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
      <legend style={{ fontWeight: 600, marginBottom: '.4rem' }}>What gets checked</legend>
      <div className="stack" style={{ gap: '.6rem' }}>
        {lines.map((line, index) => (
          <div key={index} className="row" style={{ alignItems: 'flex-start', gap: '.5rem', flexWrap: 'wrap' }}>
            <input aria-label={`Line ${index + 1}`} value={line.label} onChange={(event) => update(index, { label: event.target.value })} placeholder="e.g. Floors cleaned and dry" style={{ flex: '1 1 14rem' }} maxLength={200} />
            <label className="check" style={{ minHeight: 44 }}>
              <input type="checkbox" checked={line.critical} onChange={(event) => update(index, { critical: event.target.checked })} />
              <span>Critical</span>
            </label>
            <button type="button" className="btn icon" aria-label={`Remove line ${index + 1}`} onClick={() => onChange(lines.filter((_, position) => position !== index))} disabled={lines.length === 1}>✕</button>
          </div>
        ))}
      </div>
      {error ? <span className="error" role="alert">{error}</span> : null}
      <button type="button" className="btn small" style={{ marginTop: '.6rem' }} onClick={() => onChange([...lines, { label: '', critical: false }])}>＋ Add a line</button>
    </fieldset>
  );
}

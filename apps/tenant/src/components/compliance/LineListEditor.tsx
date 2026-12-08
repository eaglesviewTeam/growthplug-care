'use client';

import type { LineListEditorProps } from '../../interfaces/framework.interface';
import { newId } from '../../lib/reorder';
import { useDragReorder } from '../../lib/useDragReorder';

/** A list edited one entry per row, with no length limit, that can be dragged into order. */
export function LineListEditor({ label, hint, lines, onChange, addLabel, placeholder }: LineListEditorProps) {
  const { rowProps, handleProps, step } = useDragReorder(lines, onChange);
  const update = (key: string, text: string) => onChange(lines.map((line) => (line.key === key ? { ...line, text } : line)));
  return (
    <fieldset className="field" style={{ border: 0, padding: 0, margin: '0 0 .9rem' }}>
      <legend style={{ fontWeight: 600, marginBottom: '.3rem' }}>{label}</legend>
      {hint ? <div className="hint" style={{ marginBottom: '.4rem' }}>{hint}</div> : null}
      {lines.length ? (
        <ol className="line-list">
          {lines.map((line, index) => {
            const drag = rowProps(index);
            return (
              <li key={line.key} {...drag} className={`line-item ${drag.className}`}>
                <span className="drag-handle" aria-hidden="true" title="Drag to reorder" {...handleProps(index)}>⠿</span>
                <div className="grow">
                  <textarea aria-label={`${label} ${index + 1}`} rows={1} value={line.text} placeholder={placeholder} onChange={(event) => update(line.key, event.target.value)} />
                </div>
                <div className="line-tools">
                  <button type="button" aria-label={`Move ${label.toLowerCase()} ${index + 1} up`} disabled={index === 0} onClick={() => step(index, -1)}>↑</button>
                  <button type="button" aria-label={`Move ${label.toLowerCase()} ${index + 1} down`} disabled={index === lines.length - 1} onClick={() => step(index, 1)}>↓</button>
                  <button type="button" aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} onClick={() => onChange(lines.filter((entry) => entry.key !== line.key))}>✕</button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
      <button type="button" className="btn small" onClick={() => onChange([...lines, { key: newId(), text: '' }])}>＋ {addLabel}</button>
    </fieldset>
  );
}

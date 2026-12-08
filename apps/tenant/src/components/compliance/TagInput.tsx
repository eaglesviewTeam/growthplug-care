'use client';

import { useId, useState } from 'react';
import type { TagInputProps } from '../../interfaces/framework.interface';
import { parseTags } from '../../lib/framework-lines';

/** Tags typed with commas between them. A comma or Enter turns what was typed into a tag. */
export function TagInput({ label, hint, tags, onChange }: TagInputProps) {
  const id = useId();
  const [draft, setDraft] = useState('');
  const commit = (text: string) => {
    const added = parseTags(text);
    if (added.length) onChange(parseTags([...tags, ...added].join(',')));
    setDraft('');
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="tag-input">
        {tags.map((tag) => (
          <span key={tag} className="tag-chip">{tag}<button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(tags.filter((entry) => entry !== tag))}>✕</button></span>
        ))}
        <input
          id={id}
          value={draft}
          placeholder={tags.length ? '' : 'Type, then press comma or Enter'}
          onChange={(event) => { const value = event.target.value; if (value.includes(',')) commit(value); else setDraft(value); }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') { event.preventDefault(); commit(draft); }
            if (event.key === 'Backspace' && !draft && tags.length) onChange(tags.slice(0, -1));
          }}
          onBlur={() => commit(draft)}
        />
      </div>
      {hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

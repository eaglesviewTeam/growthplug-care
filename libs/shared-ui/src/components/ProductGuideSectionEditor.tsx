'use client';

import { useState } from 'react';
import type { ProductGuideBlock } from '@growthplug-care/shared-types';
import { blockToDraft, draftToBlock, type GuideBlockDraft } from '../lib/product-guide.helpers';

const BLOCK_TYPES: Array<{ label: string; draft: Pick<GuideBlockDraft, 'type' | 'kind'> }> = [
  { label: 'Paragraph', draft: { type: 'paragraph', kind: 'note' } },
  { label: 'Steps', draft: { type: 'steps', kind: 'note' } },
  { label: 'List', draft: { type: 'list', kind: 'note' } },
  { label: 'Note', draft: { type: 'callout', kind: 'note' } },
  { label: 'Tip', draft: { type: 'callout', kind: 'tip' } },
  { label: 'Warning', draft: { type: 'callout', kind: 'warning' } },
  { label: 'Table', draft: { type: 'table', kind: 'note' } },
];

const HINTS: Record<GuideBlockDraft['type'], string> = {
  paragraph: 'Write the text. Put **two asterisks** around the name of a button or page.',
  callout: 'Write the note. Put **two asterisks** around the name of a button or page.',
  steps: 'One step on each line. They are numbered for you.',
  list: 'One point on each line.',
  table: 'First line is the headings, then one row per line. Split cells with a | bar.',
};

const labelOf = (draft: GuideBlockDraft) => (draft.type === 'callout' ? { note: 'Note', tip: 'Tip', warning: 'Warning' }[draft.kind] : { paragraph: 'Paragraph', steps: 'Steps', list: 'List', table: 'Table', callout: 'Note' }[draft.type]);

interface ProductGuideSectionEditorProps {
  title: string;
  summary: string;
  blocks: ProductGuideBlock[];
  /** True when this section already differs from the built-in text, so it can be put back. */
  edited: boolean;
  onSave: (text: { title: string; summary: string; blocks: ProductGuideBlock[] }) => Promise<void>;
  onReset: () => Promise<void>;
  onCancel: () => void;
}

/** Rewrites one section: its title, summary and each block. Nothing is saved until Save is chosen. */
export function ProductGuideSectionEditor({ title: initialTitle, summary: initialSummary, blocks, edited, onSave, onReset, onCancel }: ProductGuideSectionEditorProps) {
  const [title, setTitle] = useState(initialTitle);
  const [summary, setSummary] = useState(initialSummary);
  const [drafts, setDrafts] = useState<GuideBlockDraft[]>(() => blocks.map(blockToDraft));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const change = (index: number, patch: Partial<GuideBlockDraft>) => setDrafts((current) => current.map((draft, at) => (at === index ? { ...draft, ...patch } : draft)));
  const shift = (index: number, direction: -1 | 1) => setDrafts((current) => {
    const next = [...current];
    const target = index + direction;
    if (target < 0 || target >= next.length) return current;
    [next[index], next[target]] = [next[target] as GuideBlockDraft, next[index] as GuideBlockDraft];
    return next;
  });

  async function save() {
    setError('');
    if (!title.trim()) return setError('Give the section a title.');
    if (!drafts.length) return setError('Add at least one block.');
    const built: ProductGuideBlock[] = [];
    for (const [index, draft] of drafts.entries()) {
      const result = draftToBlock(draft, index + 1);
      if (result.error || !result.block) return setError(result.error ?? 'A block is not valid.');
      built.push(result.block);
    }
    setBusy(true);
    try { await onSave({ title: title.trim(), summary: summary.trim(), blocks: built }); } catch (problem) { setError(problem instanceof Error ? problem.message : 'That could not be saved. Try again.'); } finally { setBusy(false); }
  }

  async function reset() {
    if (!window.confirm('Put this section back to its original wording? Your edits to it will be lost.')) return;
    setBusy(true);
    setError('');
    try { await onReset(); } catch (problem) { setError(problem instanceof Error ? problem.message : 'That could not be reset. Try again.'); setBusy(false); }
  }

  return (
    <div className="pg-editor">
      <label className="field"><span className="label">Title</span><input type="text" value={title} maxLength={160} onChange={(event) => setTitle(event.target.value)} /></label>
      <label className="field"><span className="label">Summary</span><input type="text" value={summary} maxLength={400} onChange={(event) => setSummary(event.target.value)} /></label>
      {drafts.map((draft, index) => (
        <div key={index} className="pg-editor-block">
          <div className="row between">
            <strong>{index + 1}. {labelOf(draft)}</strong>
            <span className="row">
              <button type="button" className="btn small" disabled={index === 0} aria-label={`Move block ${index + 1} up`} onClick={() => shift(index, -1)}>Up</button>
              <button type="button" className="btn small" disabled={index === drafts.length - 1} aria-label={`Move block ${index + 1} down`} onClick={() => shift(index, 1)}>Down</button>
              <button type="button" className="btn small danger" aria-label={`Remove block ${index + 1}`} onClick={() => setDrafts((current) => current.filter((_, at) => at !== index))}>Remove</button>
            </span>
          </div>
          <textarea rows={draft.type === 'paragraph' || draft.type === 'callout' ? 3 : 5} value={draft.text} maxLength={20000} aria-label={`Block ${index + 1} text`} onChange={(event) => change(index, { text: event.target.value })} />
          <small className="muted">{HINTS[draft.type]}</small>
        </div>
      ))}
      <div className="row pg-editor-add" role="group" aria-label="Add a block">
        <span className="muted small-text">Add:</span>
        {BLOCK_TYPES.map((entry) => <button key={entry.label} type="button" className="btn small" onClick={() => setDrafts((current) => [...current, { ...entry.draft, text: '' }])}>{entry.label}</button>)}
      </div>
      {error ? <p role="alert" className="field-error">{error}</p> : null}
      <div className="row">
        <button type="button" className="btn primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save section'}</button>
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancel</button>
        {edited ? <button type="button" className="btn danger" disabled={busy} onClick={() => void reset()}>Back to original wording</button> : null}
      </div>
    </div>
  );
}

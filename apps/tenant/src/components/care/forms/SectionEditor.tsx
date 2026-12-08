'use client';

import { TextField } from '@growthplug-care/shared-ui';
import type { SectionEditorProps } from '../../../interfaces/care-form.interface';
import { moved, newId } from '../../../lib/reorder';
import { QuestionEditor } from './QuestionEditor';

/** A sub-form: a titled group of questions that can be reordered. */
export function SectionEditor({ section, earlier, index, count, disabled, onChange, onMove, onRemove }: SectionEditorProps) {
  const questions = section.questions;
  const set = (next: typeof questions) => onChange({ ...section, questions: next });
  return (
    <section className="card stack" aria-label={section.title || `Section ${index + 1}`}>
      <TextField label={`Section ${index + 1} title`} value={section.title} onChange={(title) => onChange({ ...section, title })} disabled={disabled} required />
      {questions.map((question, position) => (
        <QuestionEditor
          key={question.id}
          question={question}
          earlier={[...earlier, ...questions.slice(0, position)]}
          index={position}
          count={questions.length}
          disabled={disabled}
          onChange={(next) => set(questions.map((item, at) => (at === position ? next : item)))}
          onMove={(step) => set(moved(questions, position, step))}
          onRemove={() => set(questions.filter((_, at) => at !== position))}
        />
      ))}
      {!disabled ? (
        <div className="row">
          <button type="button" className="btn" onClick={() => set([...questions, { id: newId(), label: '', type: 'SHORT_TEXT', required: false }])}>Add a question</button>
          <button type="button" className="btn small" onClick={() => onMove(-1)} disabled={index === 0}>Move section up</button>
          <button type="button" className="btn small" onClick={() => onMove(1)} disabled={index === count - 1}>Move section down</button>
          <button type="button" className="btn small danger" onClick={onRemove}>Remove section</button>
        </div>
      ) : null}
    </section>
  );
}

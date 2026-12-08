'use client';

import { SelectMenu } from '@growthplug-care/shared-ui';
import type { EditableQuestion, QuestionListEditorProps } from '../../interfaces/framework.interface';
import { FRAMEWORK_DEFAULT_ITEM_POINTS } from '../../constants/frameworks';
import { newId } from '../../lib/reorder';
import { useDragReorder } from '../../lib/useDragReorder';

const pointsOf = (value: string): number | null => (value === '' ? null : Math.max(0, Math.min(100, Number(value))));

/** Assessment questions, one per row, each with the points a Yes, a No and attached evidence are worth. */
export function QuestionListEditor({ questions, onChange, evidenceChoices }: QuestionListEditorProps) {
  const { rowProps, handleProps, step } = useDragReorder(questions, onChange);
  const update = (key: string, patch: Partial<EditableQuestion>) => onChange(questions.map((question) => (question.key === key ? { ...question, ...patch } : question)));
  const add = () => onChange([...questions, { key: newId(), text: '', ...FRAMEWORK_DEFAULT_ITEM_POINTS, evidenceRequirement: null }]);
  return (
    <fieldset className="field" style={{ border: 0, padding: 0, margin: '0 0 .9rem' }}>
      <legend style={{ fontWeight: 600, marginBottom: '.3rem' }}>Assessment questions</legend>
      <div className="hint" style={{ marginBottom: '.4rem' }}>One question per row. Assessors answer Yes, No or N/A; the points decide the item&apos;s rating. Leave points blank to use the rating engine&apos;s defaults.</div>
      {questions.length ? (
        <ol className="line-list">
          {questions.map((question, index) => {
            const drag = rowProps(index);
            const number = index + 1;
            return (
              <li key={question.key} {...drag} className={`line-item ${drag.className}`}>
                <span className="drag-handle" aria-hidden="true" title="Drag to reorder" {...handleProps(index)}>⠿</span>
                <div className="grow">
                  <textarea aria-label={`Question ${number}`} rows={2} value={question.text} placeholder="e.g. Do staff know how to raise a safeguarding concern?" onChange={(event) => update(question.key, { text: event.target.value })} />
                  <div className="points">
                    <label>Points for Yes<input type="number" min={0} max={100} inputMode="numeric" value={question.yesPoints ?? ''} onChange={(event) => update(question.key, { yesPoints: pointsOf(event.target.value) })} /></label>
                    <label>Points for No<input type="number" min={0} max={100} inputMode="numeric" value={question.noPoints ?? ''} onChange={(event) => update(question.key, { noPoints: pointsOf(event.target.value) })} /></label>
                    <label>Extra for evidence<input type="number" min={0} max={100} inputMode="numeric" value={question.evidencePoints ?? ''} onChange={(event) => update(question.key, { evidencePoints: pointsOf(event.target.value) })} /></label>
                  </div>
                  {evidenceChoices.length ? (
                    <div className="line-field">
                      <label htmlFor={`question-evidence-${question.key}`}>Evidence that answers it</label>
                      <SelectMenu
                        id={`question-evidence-${question.key}`}
                        value={question.evidenceRequirement ?? ''}
                        placeholder="Any evidence"
                        options={evidenceChoices.map((choice) => ({ value: choice, label: choice }))}
                        onChange={(value) => update(question.key, { evidenceRequirement: value || null })}
                      />
                    </div>
                  ) : null}
                </div>
                <div className="line-tools">
                  <button type="button" aria-label={`Move question ${number} up`} disabled={index === 0} onClick={() => step(index, -1)}>↑</button>
                  <button type="button" aria-label={`Move question ${number} down`} disabled={index === questions.length - 1} onClick={() => step(index, 1)}>↓</button>
                  <button type="button" aria-label={`Remove question ${number}`} onClick={() => onChange(questions.filter((entry) => entry.key !== question.key))}>✕</button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
      <button type="button" className="btn small" onClick={add}>＋ Add a question</button>
    </fieldset>
  );
}

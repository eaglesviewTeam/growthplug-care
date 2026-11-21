'use client';

import { CHOICE_ANSWER_TYPES, CONDITION_ANSWER_TYPES, SCORED_ANSWER_TYPES } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, TextAreaField, TextField } from '@growthplug-care/shared-ui';
import { ANSWER_TYPE_OPTIONS } from '../../constants/audits';
import type { ConditionTarget, QuestionDraft } from '../../interfaces/audit.interface';
import { conditionAnswers } from '../../lib/audit-draft';

interface QuestionEditorProps {
  question: QuestionDraft;
  index: number;
  /** Questions that come before this one in the template, which it may depend on. */
  earlier: ConditionTarget[];
  onChange: (question: QuestionDraft) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
}

/** One question in the builder: wording, how it is answered, how much it counts. */
export function QuestionEditor({ question, index, earlier, onChange, onRemove, onMove }: QuestionEditorProps) {
  const patch = (changes: Partial<QuestionDraft>) => onChange({ ...question, ...changes });
  const isChoice = CHOICE_ANSWER_TYPES.includes(question.answerType);
  const scored = SCORED_ANSWER_TYPES.includes(question.answerType);
  const targets = earlier.filter((target) => CONDITION_ANSWER_TYPES.includes(target.answerType));
  const selected = targets.find((target) => target.key === question.visibleWhenKey);
  const setOption = (position: number, changes: Partial<{ label: string; score: number }>) =>
    patch({ options: question.options.map((option, current) => (current === position ? { ...option, ...changes } : option)) });

  return (
    <div className="card" style={{ background: 'var(--bg)' }}>
      <div className="row between" style={{ marginBottom: '.6rem' }}>
        <strong>Question {index + 1}</strong>
        <div className="row">
          <button type="button" className="btn small" onClick={() => onMove(-1)} aria-label="Move up">↑</button>
          <button type="button" className="btn small" onClick={() => onMove(1)} aria-label="Move down">↓</button>
          <button type="button" className="btn small danger" onClick={onRemove}>Remove</button>
        </div>
      </div>
      <TextField label="Question" value={question.text} onChange={(text) => patch({ text })} required />
      <TextAreaField label="Guidance for the auditor" value={question.guidance} onChange={(guidance) => patch({ guidance })} rows={2} hint="What good looks like, or where to check." />
      <div className="form-grid">
        <SelectField
          label="How is it answered?"
          value={question.answerType}
          onChange={(answerType) => patch({ answerType: answerType as QuestionDraft['answerType'], options: CHOICE_ANSWER_TYPES.includes(answerType as never) && question.options.length < 2 ? [{ label: '', score: 100 }, { label: '', score: 0 }] : question.options })}
          options={ANSWER_TYPE_OPTIONS}
        />
        {scored ? <TextField label="Points it is worth" type="number" value={String(question.weight)} onChange={(weight) => patch({ weight: Math.max(0, Math.min(100, Number(weight) || 0)) })} hint="0 means it is recorded but not scored." /> : null}
      </div>
      {isChoice ? (
        <div className="field">
          <span className="label">Choices and the share of points each earns (0–100)</span>
          {question.options.map((option, position) => (
            <div key={position} className="row" style={{ flexWrap: 'nowrap' }}>
              <input aria-label={`Choice ${position + 1}`} type="text" value={option.label} onChange={(event) => setOption(position, { label: event.target.value })} placeholder="Choice" />
              <input aria-label={`Points for choice ${position + 1}`} type="number" value={option.score} min={0} max={100} onChange={(event) => setOption(position, { score: Math.max(0, Math.min(100, Number(event.target.value) || 0)) })} style={{ width: 90 }} />
              <button type="button" className="btn small" onClick={() => patch({ options: question.options.filter((_, current) => current !== position) })} aria-label="Remove choice">✕</button>
            </div>
          ))}
          <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => patch({ options: [...question.options, { label: '', score: 0 }] })}>＋ Add a choice</button>
        </div>
      ) : null}
      {targets.length ? (
        <div className="form-grid">
          <SelectField
            label="Only ask this when…"
            value={question.visibleWhenKey}
            onChange={(visibleWhenKey) => patch({ visibleWhenKey, visibleWhenValue: '' })}
            options={[{ value: '', label: 'Always ask it' }, ...targets.map((target) => ({ value: target.key, label: `Question ${target.number}: ${target.text.slice(0, 50) || '(no wording yet)'}` }))]}
            hint="Show it only after an earlier question gets a certain answer."
          />
          {question.visibleWhenKey ? (
            <SelectField
              label="…was answered"
              value={question.visibleWhenValue}
              onChange={(visibleWhenValue) => patch({ visibleWhenValue })}
              options={[{ value: '', label: 'Choose an answer' }, ...(selected ? conditionAnswers(selected) : [])]}
            />
          ) : null}
        </div>
      ) : null}
      <div className="checks">
        <CheckboxField label="Must be answered" checked={question.required} onChange={(required) => patch({ required })} />
        {scored ? <CheckboxField label="Critical: failing this fails the whole audit" checked={question.isCritical} onChange={(isCritical) => patch({ isCritical })} /> : null}
        {scored ? <CheckboxField label="Ask for a comment when the answer is not full marks" checked={question.commentRequiredOnFail} onChange={(commentRequiredOnFail) => patch({ commentRequiredOnFail })} /> : null}
        {scored ? <CheckboxField label="Raise a finding when the answer is not full marks" checked={question.triggersFinding} onChange={(triggersFinding) => patch({ triggersFinding })} /> : null}
        <CheckboxField label="Needs a photo or document as evidence" checked={question.evidenceRequired} onChange={(evidenceRequired) => patch({ evidenceRequired })} />
      </div>
    </div>
  );
}

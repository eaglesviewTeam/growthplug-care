'use client';

import { CheckboxField, SelectField, TextAreaField, TextField } from '@growthplug-care/shared-ui';
import type { CareQuestionType } from '@growthplug-care/shared-types';
import { QUESTION_TYPE_OPTIONS } from '../../../constants/care-forms';
import type { QuestionEditorProps } from '../../../interfaces/care-form.interface';

const CHOICES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE'];

/** One question: its wording, how it is answered, whether it must be, and when it is asked. */
export function QuestionEditor({ question, earlier, index, count, disabled, onChange, onMove, onRemove }: QuestionEditorProps) {
  const dependable = earlier.filter((item) => item.type === 'YES_NO' || CHOICES.includes(item.type));
  const parent = dependable.find((item) => item.id === question.showWhen?.questionId);
  const answers = parent ? (parent.type === 'YES_NO' ? ['Yes', 'No'] : parent.options ?? []) : [];
  return (
    <fieldset className="card stack" disabled={disabled} style={{ gap: '.6rem' }}>
      <TextField label={`Question ${index + 1}`} value={question.label} onChange={(label) => onChange({ ...question, label })} required />
      <SelectField label="Answered with" value={question.type} onChange={(type) => onChange({ ...question, type: type as CareQuestionType, options: CHOICES.includes(type) ? question.options ?? ['', ''] : undefined })} options={QUESTION_TYPE_OPTIONS} disabled={disabled} />
      {CHOICES.includes(question.type) ? (
        <TextAreaField label="Choices, one per line" value={(question.options ?? []).join('\n')} onChange={(value) => onChange({ ...question, options: value.split('\n') })} rows={4} />
      ) : null}
      <CheckboxField label="This question must be answered" checked={question.required} onChange={(required) => onChange({ ...question, required })} disabled={disabled} />
      {dependable.length ? (
        <>
          <SelectField label="Ask only when" value={question.showWhen?.questionId ?? ''} onChange={(questionId) => onChange({ ...question, showWhen: questionId ? { questionId, equals: '' } : null })} options={[{ value: '', label: 'Always ask' }, ...dependable.map((item) => ({ value: item.id, label: item.label || 'Untitled question' }))]} disabled={disabled} />
          {parent ? <SelectField label="…is answered" value={question.showWhen?.equals ?? ''} onChange={(equals) => onChange({ ...question, showWhen: { questionId: parent.id, equals } })} options={answers.filter(Boolean).map((value) => ({ value, label: value }))} placeholder="Choose an answer" disabled={disabled} /> : null}
        </>
      ) : null}
      <div className="row">
        <button type="button" className="btn small" onClick={() => onMove(-1)} disabled={index === 0}>Move up</button>
        <button type="button" className="btn small" onClick={() => onMove(1)} disabled={index === count - 1}>Move down</button>
        <button type="button" className="btn small danger" onClick={onRemove}>Remove question</button>
      </div>
    </fieldset>
  );
}

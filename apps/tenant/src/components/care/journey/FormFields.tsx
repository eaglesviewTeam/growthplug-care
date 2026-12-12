'use client';

import { MultiSelectField, RadioGroupField, SelectField, TextAreaField, TextField } from '@growthplug-care/shared-ui';
import { visibleQuestions, type CareFormAnswer, type CareQuestion } from '@growthplug-care/shared-types';
import type { FormFieldsProps } from '../../../interfaces/care-journey.interface';
import { EvidenceCapture } from '../../evidence/EvidenceCapture';

const choices = (values: string[]) => values.map((value) => ({ value, label: value }));

/** Draws the questions that apply, section by section, from a form's definition. */
export function FormFields({ definition, answers, onChange, evidence = {}, onEvidenceChange }: FormFieldsProps) {
  const visible = new Set(visibleQuestions(definition, answers).map((question) => question.id));
  const set = (id: string, value: CareFormAnswer | undefined) => {
    const next = { ...answers };
    if (value === undefined || value === '') delete next[id];
    else next[id] = value;
    onChange(next);
  };

  function field(question: CareQuestion) {
    const value = answers[question.id];
    const text = value === undefined ? '' : String(value);
    const shared = { label: question.label, hint: question.help, required: question.required };
    switch (question.type) {
      case 'EVIDENCE':
        return (
          <div>
            <EvidenceCapture label={`${question.label}${question.required ? ' *' : ''}`} items={evidence[question.id] ?? []} onChange={(items) => { onEvidenceChange?.(question.id, items); set(question.id, items.length ? items.map((item) => item.file.name).join(', ') : undefined); }} />
            {question.help ? <p className="muted small-text">{question.help}</p> : null}
          </div>
        );
      case 'LONG_TEXT':
        return <TextAreaField {...shared} value={text} onChange={(next) => set(question.id, next)} rows={4} />;
      case 'NUMBER':
        return <TextField {...shared} type="number" value={text} onChange={(next) => set(question.id, next === '' ? undefined : Number(next))} />;
      case 'DATE':
        return <TextField {...shared} type="date" value={text} onChange={(next) => set(question.id, next)} />;
      case 'YES_NO':
        return <RadioGroupField label={`${question.label}${question.required ? ' *' : ''}`} hint={question.help} options={choices(['Yes', 'No'])} value={value === undefined ? '' : value ? 'Yes' : 'No'} onChange={(next) => set(question.id, next === 'Yes')} />;
      case 'SINGLE_CHOICE':
        return <SelectField {...shared} value={text} onChange={(next) => set(question.id, next)} options={choices(question.options ?? [])} placeholder="Choose one" />;
      case 'MULTIPLE_CHOICE':
        return <MultiSelectField label={`${question.label}${question.required ? ' *' : ''}`} hint={question.help} options={choices(question.options ?? [])} value={Array.isArray(value) ? value : []} onChange={(next) => set(question.id, next.length ? next : undefined)} />;
      default:
        return <TextField {...shared} value={text} onChange={(next) => set(question.id, next)} />;
    }
  }

  return (
    <div className="stack">
      {definition.sections.map((section) => (
        <fieldset key={section.id} className="card stack">
          <legend><strong>{section.title}</strong></legend>
          {section.questions.filter((question) => visible.has(question.id)).map((question) => <div key={question.id}>{field(question)}</div>)}
        </fieldset>
      ))}
    </div>
  );
}

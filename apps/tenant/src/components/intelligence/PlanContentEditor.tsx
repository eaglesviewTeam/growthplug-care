'use client';

import type { ImprovementPlanContent, ImprovementPlanStep } from '@growthplug-care/shared-types';
import { CheckboxField, TextAreaField, TextField } from '@growthplug-care/shared-ui';

const lines = (values: string[]) => values.join('\n');
const fromLines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);

interface EditorProps {
  content: ImprovementPlanContent;
  onChange: (content: ImprovementPlanContent) => void;
}

/** Edits every part of a plan. Lists are typed one item per line. */
export function PlanContentEditor({ content, onChange }: EditorProps) {
  const setStep = (index: number, patch: Partial<ImprovementPlanStep>) => onChange({ ...content, steps: content.steps.map((step, position) => (position === index ? { ...step, ...patch } : step)) });
  return (
    <div className="stack">
      <TextAreaField label="Objective" value={content.objective} onChange={(objective) => onChange({ ...content, objective })} rows={2} maxLength={600} />
      <TextAreaField label="Likely root causes (one per line)" value={lines(content.rootCauses)} onChange={(text) => onChange({ ...content, rootCauses: fromLines(text) })} rows={3} />
      <fieldset style={{ border: 0, padding: 0 }}>
        <legend><strong>Goals</strong></legend>
        {content.goals.map((goal, index) => (
          <div key={index} className="card" style={{ marginBottom: '.5rem' }}>
            <TextField label="Goal" value={goal.title} onChange={(title) => onChange({ ...content, goals: content.goals.map((entry, position) => (position === index ? { ...entry, title } : entry)) })} />
            <TextField label="How it is measured" value={goal.measure} onChange={(measure) => onChange({ ...content, goals: content.goals.map((entry, position) => (position === index ? { ...entry, measure } : entry)) })} />
            <TextField label="Target date" type="date" value={goal.targetDate} onChange={(targetDate) => onChange({ ...content, goals: content.goals.map((entry, position) => (position === index ? { ...entry, targetDate } : entry)) })} />
            <button type="button" className="btn small danger" onClick={() => onChange({ ...content, goals: content.goals.filter((_, position) => position !== index) })}>Remove this goal</button>
          </div>
        ))}
        <button type="button" className="btn small" onClick={() => onChange({ ...content, goals: [...content.goals, { title: '', measure: '', targetDate: '' }] })}>＋ Add a goal</button>
      </fieldset>
      <fieldset style={{ border: 0, padding: 0 }}>
        <legend><strong>Steps</strong></legend>
        {content.steps.map((step, index) => (
          <div key={index} className="card" style={{ marginBottom: '.5rem' }}>
            <TextField label={`Step ${index + 1}`} value={step.title} onChange={(title) => setStep(index, { title })} maxLength={200} />
            <TextField label="Suggested role" value={step.ownerSuggestion} onChange={(ownerSuggestion) => setStep(index, { ownerSuggestion })} maxLength={80} />
            <TextField label="Days after the plan starts" type="number" value={String(step.dueInDays)} onChange={(value) => setStep(index, { dueInDays: Number(value) || 1 })} />
            {step.actions?.length ? <p className="cell-sub">Actions already raised: {step.actions.map((action) => action.reference).join(', ')}</p> : null}
            <button type="button" className="btn small danger" disabled={content.steps.length === 1} onClick={() => onChange({ ...content, steps: content.steps.filter((_, position) => position !== index) })}>Remove this step</button>
          </div>
        ))}
        <button type="button" className="btn small" onClick={() => onChange({ ...content, steps: [...content.steps, { title: '', ownerSuggestion: 'Care home manager', dueInDays: 14, linkedReferences: [] }] })}>＋ Add a step</button>
      </fieldset>
      <TextAreaField label="Risks to the plan (one per line)" value={lines(content.risks)} onChange={(text) => onChange({ ...content, risks: fromLines(text) })} rows={3} />
      <TextAreaField label="How success will be measured (one per line)" value={lines(content.successMeasures)} onChange={(text) => onChange({ ...content, successMeasures: fromLines(text) })} rows={3} />
    </div>
  );
}

interface ViewProps {
  content: ImprovementPlanContent;
  /** Steps that can be ticked to raise actions. */
  selectable: boolean;
  selected: number[];
  onToggle: (index: number) => void;
}

/** The plan as read-only text, with a tick box on each step that has no action yet. */
export function PlanContentView({ content, selectable, selected, onToggle }: ViewProps) {
  const list = (items: string[]) => (items.length ? <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="muted">None written.</p>);
  return (
    <div className="stack">
      <section><h2>Objective</h2><p>{content.objective}</p></section>
      <section><h2>Likely root causes</h2>{list(content.rootCauses)}</section>
      <section>
        <h2>Goals</h2>
        {content.goals.length ? <ul>{content.goals.map((goal, index) => <li key={index}><strong>{goal.title}</strong>{goal.measure ? ` — ${goal.measure}` : ''}{goal.targetDate ? ` (by ${goal.targetDate})` : ''}</li>)}</ul> : <p className="muted">None written.</p>}
      </section>
      <section>
        <h2>Steps</h2>
        <ol style={{ paddingLeft: '1.25rem' }}>
          {content.steps.map((step, index) => (
            <li key={index} style={{ marginBottom: '.75rem' }}>
              <div className="row between" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
                <div>
                  <strong>{step.title}</strong>
                  <div className="cell-sub">Suggested role: {step.ownerSuggestion} · within {step.dueInDays} day{step.dueInDays === 1 ? '' : 's'}{step.linkedReferences.length ? ` · records: ${step.linkedReferences.join(', ')}` : ''}</div>
                  {step.actions?.map((action) => <div key={action.id} className="cell-sub">Action {action.reference}: {action.status.toLowerCase().replace(/_/g, ' ')}</div>)}
                </div>
                {selectable && !step.actions?.length ? <CheckboxField label="Raise an action" checked={selected.includes(index)} onChange={() => onToggle(index)} /> : null}
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section><h2>Risks to the plan</h2>{list(content.risks)}</section>
      <section><h2>How success will be measured</h2>{list(content.successMeasures)}</section>
    </div>
  );
}

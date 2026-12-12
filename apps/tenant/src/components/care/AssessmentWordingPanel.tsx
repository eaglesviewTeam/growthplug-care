'use client';

import { useState } from 'react';
import { ASSESSMENT_TOOL_NOTICE, type AssessmentWordingView } from '@growthplug-care/shared-types';
import { SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { AssessmentWordingPanelProps } from '../../interfaces/assessment-wording.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { clearAssessmentTypesCache } from './RecordAssessmentPanel';

/** Reword the questions and answers of one assessment. The points beside each answer are shown but cannot be changed. */
export function AssessmentWordingPanel({ tool, onClose, onSaved }: AssessmentWordingPanelProps) {
  const [description, setDescription] = useState(tool.description);
  const [questions, setQuestions] = useState(() => Object.fromEntries(tool.questions.map((question) => [question.id, { label: question.label, options: question.options.map((option) => option.label) }])));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const setLabel = (id: string, label: string) => setQuestions((current) => ({ ...current, [id]: { ...current[id], label } }));
  const setOption = (id: string, index: number, value: string) => setQuestions((current) => ({ ...current, [id]: { ...current[id], options: current[id].options.map((entry, position) => (position === index ? value : entry)) } }));

  async function finish(request: Promise<AssessmentWordingView[]>, message: string) {
    setBusy(true);
    setError('');
    try {
      const tools = await request;
      clearAssessmentTypesCache();
      toast(message);
      onSaved(tools);
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={tool.label} open onClose={onClose} footer={<>
      {tool.isCustomised ? <button type="button" className="btn" disabled={busy} onClick={() => finish(services.care.assessmentWording.reset(tool.type), 'Back to the built-in words.')}>Use the built-in words</button> : null}
      <button type="button" className="btn" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={busy} onClick={() => finish(services.care.assessmentWording.save(tool.type, { description, questions }), 'Saved.')}>{busy ? 'Saving…' : 'Save'}</button>
    </>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>You can change the words. How many answers there are, the points and the risk levels stay the same, so a result is worked out the same way. Assessments already recorded keep the words they were answered with. {ASSESSMENT_TOOL_NOTICE}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <TextAreaField label="What this assessment is for" value={description} onChange={setDescription} rows={2} />
        {tool.questions.map((question) => (
          <fieldset key={question.id} className="card" style={{ padding: '.9rem' }}>
            <TextField label="Question" value={questions[question.id].label} onChange={(value) => setLabel(question.id, value)} hint={questions[question.id].label === question.defaultLabel ? undefined : `Built-in: ${question.defaultLabel}`} />
            {question.options.map((option, index) => (
              <TextField key={index} label={`Answer worth ${option.points} ${option.points === 1 ? 'point' : 'points'}`} value={questions[question.id].options[index]} onChange={(value) => setOption(question.id, index, value)} hint={questions[question.id].options[index] === option.defaultLabel ? undefined : `Built-in: ${option.defaultLabel}`} />
            ))}
          </fieldset>
        ))}
      </div>
    </SideSlider>
  );
}

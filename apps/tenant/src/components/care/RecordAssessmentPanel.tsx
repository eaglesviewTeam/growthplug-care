'use client';

import { useEffect, useMemo, useState } from 'react';
import { SelectField, SideSlider, StatusFrom, TextAreaField, toast } from '@growthplug-care/shared-ui';
import {
  ASSESSMENT_TOOL_NOTICE,
  assessmentAnswerProblems,
  scoreAssessment,
  type AssessmentDefinition,
  type AssessmentDetail,
  type AssessmentType,
} from '@growthplug-care/shared-types';
import { RISK_LEVEL_TONES } from '../../constants/care';
import type { StagedEvidence } from '../../interfaces/evidence-capture.interface';
import { services } from '../../lib/api';
import { careRecordTarget, uploadStagedEvidence } from '../../lib/evidence-capture';
import { EvidenceCapture } from '../evidence/EvidenceCapture';
import { messageOf } from '../../lib/validation';

interface RecordAssessmentPanelProps {
  resident: { id: string; name: string; reference: string };
  defaultType?: AssessmentType;
  onClose: () => void;
  onSaved: (result: AssessmentDetail) => void;
  /** Called from the result screen when a high result has no matching care plan. */
  onWritePlan?: (domain: string) => void;
}

let cachedTypes: AssessmentDefinition[] | null = null;

/** Forget the question sets, so the next assessment picks up reworded questions. */
export function clearAssessmentTypesCache(): void {
  cachedTypes = null;
}

/** Asks the questions for one assessment and shows the result as the answers come in. */
export function RecordAssessmentPanel({ resident, defaultType = 'FALLS', onClose, onSaved, onWritePlan }: RecordAssessmentPanelProps) {
  const [types, setTypes] = useState<AssessmentDefinition[]>(cachedTypes ?? []);
  const [type, setType] = useState<AssessmentType>(defaultType);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [riskLevel, setRiskLevel] = useState('');
  const [outcome, setOutcome] = useState('');
  const [notes, setNotes] = useState('');
  const [evidence, setEvidence] = useState<StagedEvidence[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AssessmentDetail | null>(null);

  useEffect(() => {
    if (cachedTypes) return;
    services.care.assessmentTypes().then((response) => { cachedTypes = response.types; setTypes(response.types); }).catch((failure) => setError(messageOf(failure)));
  }, []);

  const definition = types.find((entry) => entry.type === type);
  const live = useMemo(() => (definition && !definition.freeForm && !assessmentAnswerProblems(definition, answers).length ? scoreAssessment(definition, answers) : null), [definition, answers]);

  function chooseType(next: string) {
    setType(next as AssessmentType);
    setAnswers({});
    setRiskLevel('');
    setError('');
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      const saved = await services.care.assessments.record({ residentId: resident.id, type, ...(definition?.freeForm ? { riskLevel, outcome } : { answers }), notes });
      const failed = await uploadStagedEvidence(evidence, careRecordTarget(resident.id, `${saved.typeLabel} evidence`));
      toast(failed ? `Assessment saved, but ${failed} file${failed === 1 ? '' : 's'} could not be added.` : 'Assessment saved.');
      setResult(saved);
      onSaved(saved);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const needsPlan = result.suggestedCarePlanDomain && !result.hasActivePlanForDomain;
    return (
      <SideSlider title="Assessment saved" open onClose={onClose} footer={<button type="button" className="btn primary" onClick={onClose}>Done</button>}>
        <p><strong>{result.typeLabel}</strong>{result.score !== null ? `: score ${result.score}` : ''}</p>
        {result.riskLevel ? <p><StatusFrom map={RISK_LEVEL_TONES} value={result.riskLevel} /> {result.bandLabel ?? ''}</p> : null}
        {result.nextDueAt ? <p className="muted">The next one is due on {new Date(result.nextDueAt).toLocaleDateString()}.</p> : null}
        {needsPlan ? (
          <div className="alert a" role="status">
            <span>This result points to the <strong>{result.suggestedCarePlanDomain}</strong> care plan, and none is in use.{' '}
              {onWritePlan ? <button type="button" className="btn small" onClick={() => { onWritePlan(result.suggestedCarePlanDomain as string); onClose(); }}>Write that care plan</button> : null}
            </span>
          </div>
        ) : null}
        <p className="muted small-text">{ASSESSMENT_TOOL_NOTICE}</p>
      </SideSlider>
    );
  }

  return (
    <SideSlider
      title={`Assessment for ${resident.name}`}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !definition || (!definition.freeForm && !live) || (definition.freeForm && !riskLevel)}>{busy ? 'Saving…' : 'Save assessment'}</button></>}
    >
      <div className="alert b" role="note"><span>{ASSESSMENT_TOOL_NOTICE}</span></div>
      <p className="muted small-text" style={{ marginTop: 0 }}>{resident.reference}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <SelectField label="Which assessment?" value={type} onChange={chooseType} options={types.map((entry) => ({ value: entry.type, label: entry.label }))} />
      {definition ? <p className="muted small-text">{definition.description}</p> : <div className="skeleton" style={{ height: 80 }} aria-busy="true" />}

      {definition?.questions.map((question) => (
        <fieldset key={question.id} style={{ border: 0, padding: 0, margin: '0 0 1.1rem' }}>
          <legend style={{ fontWeight: 600, marginBottom: '.4rem' }}>{question.label}</legend>
          <div className="row">
            {question.options.map((option, index) => (
              <button key={option.label} type="button" className={`btn${answers[question.id] === index ? ' primary' : ''}`} aria-pressed={answers[question.id] === index} onClick={() => setAnswers((current) => ({ ...current, [question.id]: index }))}>{option.label}</button>
            ))}
          </div>
        </fieldset>
      ))}

      {definition?.freeForm ? (
        <>
          <SelectField label="What level did you find?" value={riskLevel} onChange={setRiskLevel} placeholder="Choose one" options={Object.entries(RISK_LEVEL_TONES).map(([value, entry]) => ({ value, label: entry.label }))} required />
          <TextAreaField label="What did you find?" value={outcome} onChange={setOutcome} rows={4} required />
        </>
      ) : null}

      {live ? <div className="alert g" role="status"><span><strong>Score {live.score}:</strong> {live.bandLabel}</span></div> : null}
      <TextAreaField label="Notes (optional)" value={notes} onChange={setNotes} rows={3} />
      <EvidenceCapture label="Photo or file as evidence" items={evidence} onChange={setEvidence} />
    </SideSlider>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { SideSlider, toast } from '@growthplug-care/shared-ui';
import { allQuestions, answerProblems, type CareFormAnswers, type CareFormDefinition } from '@growthplug-care/shared-types';
import type { FillStaffFormPanelProps } from '../../../interfaces/staff-forms.interface';
import type { StagedEvidence } from '../../../interfaces/evidence-capture.interface';
import { services } from '../../../lib/api';
import { staffFormTarget, uploadStagedEvidence } from '../../../lib/evidence-capture';
import { messageOf } from '../../../lib/validation';
import { FormFields } from '../journey/FormFields';

/** A member of staff fills in a form assigned to them. */
export function FillStaffFormPanel({ assignmentId, formName, onClose, onSaved }: FillStaffFormPanelProps) {
  const [definition, setDefinition] = useState<CareFormDefinition | null>(null);
  const [answers, setAnswers] = useState<CareFormAnswers>({});
  const [evidence, setEvidence] = useState<Record<string, StagedEvidence[]>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.careForms.staffForms.sheet(assignmentId).then((sheet) => setDefinition(sheet.definition)).catch((failure) => setError(messageOf(failure)));
  }, [assignmentId]);

  async function save() {
    if (!definition) return;
    const problems = answerProblems(definition, answers);
    if (problems.length) return setError(problems.join(' '));
    setBusy(true);
    setError('');
    try {
      const saved = await services.careForms.staffForms.submit(assignmentId, answers);
      let failed = 0;
      for (const question of allQuestions(definition)) {
        const items = evidence[question.id];
        if (items?.length) failed += await uploadStagedEvidence(items, staffFormTarget(saved.id, `${formName}: ${question.label}`));
      }
      if (failed) toast(`${failed} file${failed === 1 ? '' : 's'} could not be added.`, 'error');
      toast('Saved.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={formName} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !definition}>{busy ? 'Saving…' : 'Save answers'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {definition ? <FormFields definition={definition} answers={answers} onChange={setAnswers} evidence={evidence} onEvidenceChange={(id, items) => setEvidence((current) => ({ ...current, [id]: items }))} /> : error ? null : <p>Loading…</p>}
    </SideSlider>
  );
}

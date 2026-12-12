'use client';

import { useEffect, useState } from 'react';
import { SideSlider, toast } from '@growthplug-care/shared-ui';
import { answerProblems, type CareFormAnswers, type ResidentFormSheet } from '@growthplug-care/shared-types';
import type { FillFormPanelProps } from '../../../interfaces/care-journey.interface';
import { services } from '../../../lib/api';
import type { StagedEvidence } from '../../../interfaces/evidence-capture.interface';
import { careRecordTarget, uploadStagedEvidence } from '../../../lib/evidence-capture';
import { messageOf } from '../../../lib/validation';
import { allQuestions } from '@growthplug-care/shared-types';
import { FormFields } from './FormFields';

export function FillFormPanel({ residentId, residentName, formKey, onClose, onSaved }: FillFormPanelProps) {
  const [sheet, setSheet] = useState<ResidentFormSheet | null>(null);
  const [answers, setAnswers] = useState<CareFormAnswers>({});
  const [evidence, setEvidence] = useState<Record<string, StagedEvidence[]>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.careJourney.sheet(residentId, formKey).then((loaded) => { setSheet(loaded); setAnswers(loaded.answers); }).catch((failure) => setError(messageOf(failure)));
  }, [residentId, formKey]);

  async function save() {
    if (!sheet) return;
    const problems = answerProblems(sheet.definition, answers);
    if (problems.length) return setError(problems.join(' '));
    setBusy(true);
    setError('');
    try {
      const saved = await services.careJourney.submit(residentId, formKey, answers);
      let failed = 0;
      for (const question of allQuestions(sheet.definition)) {
        const items = evidence[question.id];
        if (items?.length) failed += await uploadStagedEvidence(items, careRecordTarget(residentId, `${sheet.name}: ${question.label}`));
      }
      if (failed) toast(`${failed} file${failed === 1 ? '' : 's'} could not be added.`, 'error');
      toast(saved.status === 'APPROVED' ? 'Saved.' : 'Sent to a manager for approval.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={sheet?.name ?? 'Form'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !sheet}>{busy ? 'Saving…' : 'Save answers'}</button></>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>{residentName}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {sheet?.latest?.status === 'PENDING' ? <div className="alert b" role="note">An earlier version is waiting for approval. Saving replaces it.</div> : null}
      {sheet ? <FormFields definition={sheet.definition} answers={answers} onChange={setAnswers} evidence={evidence} onEvidenceChange={(id, items) => setEvidence((current) => ({ ...current, [id]: items }))} /> : error ? null : <p>Loading…</p>}
    </SideSlider>
  );
}

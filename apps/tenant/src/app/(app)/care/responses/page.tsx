'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { CareResponseDetail } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextAreaField, formatDate, toast } from '@growthplug-care/shared-ui';
import { AnswerList } from '../../../../components/care/journey/AnswerList';
import { RESPONSE_STATUS_TONES } from '../../../../constants/care-journey';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

function ResponseView() {
  const id = useSearchParams().get('id') ?? '';
  const [response, setResponse] = useState<CareResponseDetail | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (id) services.careJourney.response(id).then(setResponse).catch((failure) => setError(messageOf(failure)));
  }, [id]);

  if (!response) return error ? <div className="alert r" role="alert">{error}</div> : <div className="card empty">Loading…</div>;

  async function decide(decision: 'APPROVE' | 'REJECT') {
    setError('');
    try {
      setResponse(await services.careJourney.decide(response!.id, { decision, note }));
      toast(decision === 'APPROVE' ? 'Approved.' : 'Sent back.');
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  return (
    <>
      <PageHeader title={response.formName} subtitle={`${response.resident.name} · completed by ${response.submittedByName} on ${formatDate(response.submittedAt)}`} actions={<><StatusFrom map={RESPONSE_STATUS_TONES} value={response.status} /><Link className="btn" href={`/care/residents/journey/?id=${response.resident.id}`}>Care journey</Link></>} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {response.decidedByName ? <p className="muted small-text">Decided by {response.decidedByName}{response.decisionNote ? `: ${response.decisionNote}` : ''}</p> : null}
      <AnswerList definition={response.definition} answers={response.answers} previous={response.previousAnswers} />
      {response.canDecide ? (
        <div className="card stack" style={{ marginTop: '1rem' }}>
          <TextAreaField label="Note (needed when sending back)" value={note} onChange={setNote} rows={3} />
          <div className="row"><button type="button" className="btn primary" onClick={() => decide('APPROVE')}>Approve</button><button type="button" className="btn danger" onClick={() => decide('REJECT')}>Send back</button></div>
        </div>
      ) : null}
    </>
  );
}

export default function CareResponsePage() {
  return (
    <Suspense fallback={null}>
      <ResponseView />
    </Suspense>
  );
}

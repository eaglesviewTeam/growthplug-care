'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { InspectionOutcomeView } from '@growthplug-care/shared-types';
import { OutcomeDetailView } from '../../../../../../components/inspections/OutcomeDetailView';
import { services } from '../../../../../../lib/api';
import { messageOf } from '../../../../../../lib/validation';

/** One official inspection outcome on a page of its own. */
function OutcomePage() {
  const id = useSearchParams().get('id') ?? '';
  const [outcome, setOutcome] = useState<InspectionOutcomeView | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!id) { setProblem('No inspection outcome was chosen.'); return; }
    services.cqc.outcome(id).then(setOutcome).catch((error) => setProblem(messageOf(error)));
  }, [id]);

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/compliance/cqc/assessments/?group=EXTERNAL">Back to inspections</Link></p></div>;
  if (!outcome) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;
  return <OutcomeDetailView outcome={outcome} />;
}

export default function InspectionOutcomePage() {
  return <Suspense fallback={null}><OutcomePage /></Suspense>;
}

'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { CareHomeView } from '@growthplug-care/shared-types';
import { CareHomeForm } from '../../../../../components/administration/CareHomeForm';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';

function EditView() {
  const id = useSearchParams().get('id') ?? '';
  const [home, setHome] = useState<CareHomeView | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!id) { setProblem('That care home was not found.'); return; }
    services.careHomes.get(id).then(setHome).catch((error) => setProblem(messageOf(error)));
  }, [id]);

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/administration/care-homes/">Back to care homes</Link></p></div>;
  if (!home) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 320 }} /></div>;
  // Keyed by the home so the form starts again if another home is opened.
  return <CareHomeForm key={home.id} home={home} />;
}

export default function EditCareHomePage() {
  return (
    <Suspense fallback={null}>
      <EditView />
    </Suspense>
  );
}

'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { CareResponseReview } from '../../../../components/care/CareResponseReview';

function ResponseView() {
  return <CareResponseReview id={useSearchParams().get('id') ?? ''} />;
}

export default function CareResponsePage() {
  return (
    <Suspense fallback={null}>
      <ResponseView />
    </Suspense>
  );
}

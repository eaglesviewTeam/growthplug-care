'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { CarePlanDetailView } from '../../../../../components/care/CarePlanDetailView';

function DetailView() {
  return <CarePlanDetailView id={useSearchParams().get('id') ?? ''} />;
}

export default function CarePlanDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}

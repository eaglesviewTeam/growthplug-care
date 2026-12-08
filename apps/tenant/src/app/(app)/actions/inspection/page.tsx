'use client';

import { Suspense } from 'react';
import { ActionsList } from '../../../../components/actions/ActionsList';

export default function InspectionActionsPage() {
  return (
    <Suspense fallback={null}>
      <ActionsList sourceGroup="INSPECTION" />
    </Suspense>
  );
}

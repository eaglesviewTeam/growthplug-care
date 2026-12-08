'use client';

import { Suspense } from 'react';
import { ActionsList } from '../../../../components/actions/ActionsList';

export default function FeedbackActionsPage() {
  return (
    <Suspense fallback={null}>
      <ActionsList sourceGroup="FEEDBACK" />
    </Suspense>
  );
}

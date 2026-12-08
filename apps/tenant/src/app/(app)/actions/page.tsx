'use client';

import { Suspense } from 'react';
import { ActionsList } from '../../../components/actions/ActionsList';

/** Every action, whatever raised it. */
export default function ActionsPage() {
  return (
    <Suspense fallback={null}>
      <ActionsList />
    </Suspense>
  );
}

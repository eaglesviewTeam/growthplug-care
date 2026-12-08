'use client';

import { Suspense } from 'react';
import { AuditsList } from '../../../components/audits/AuditsList';

/** The audit register: every internal and external audit. */
export default function AuditsPage() {
  return (
    <Suspense fallback={null}>
      <AuditsList />
    </Suspense>
  );
}

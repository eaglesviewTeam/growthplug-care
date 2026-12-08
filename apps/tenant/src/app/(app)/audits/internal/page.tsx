'use client';

import { Suspense } from 'react';
import { AuditsList } from '../../../../components/audits/AuditsList';

export default function InternalAuditsPage() {
  return (
    <Suspense fallback={null}>
      <AuditsList auditType="INTERNAL" />
    </Suspense>
  );
}

'use client';

import { Suspense } from 'react';
import { AuditsList } from '../../../../components/audits/AuditsList';

export default function ExternalAuditsPage() {
  return (
    <Suspense fallback={null}>
      <AuditsList auditType="EXTERNAL" />
    </Suspense>
  );
}

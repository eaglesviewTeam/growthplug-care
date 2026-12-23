'use client';

import { Suspense } from 'react';
import { AuditsList } from '../../../../components/audits/AuditsList';
import { CqcTimelineCard } from '../../../../components/audits/CqcTimelineCard';

export default function ExternalAuditsPage() {
  return (
    <>
      <CqcTimelineCard />
      <Suspense fallback={null}>
        <AuditsList auditType="EXTERNAL" />
      </Suspense>
    </>
  );
}

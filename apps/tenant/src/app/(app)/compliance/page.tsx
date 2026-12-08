'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';

/** Compliance opens on its overview. Older links that carry register filters still land on the register. */
function ComplianceEntry() {
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    const query = params.toString();
    router.replace(query ? `/compliance/register/?${query}` : '/compliance/overview/');
  }, [params, router]);
  return null;
}

export default function CompliancePage() {
  return (
    <Suspense fallback={null}>
      <ComplianceEntry />
    </Suspense>
  );
}

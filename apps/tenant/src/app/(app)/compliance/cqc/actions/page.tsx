'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Improvement actions now live in the Action Center, under Inspection actions; old links land there. */
export default function ImprovementActionsMovedPage() {
  const router = useRouter();
  useEffect(() => router.replace('/actions/inspection/'), [router]);
  return null;
}

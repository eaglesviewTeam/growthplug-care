'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuthStore } from '../store/auth.store';

/** The front door: signed-in people land on the overview, everyone else on sign-in. */
export default function Home() {
  const router = useRouter();
  const { status, hydrate } = useAuthStore();
  useEffect(() => {
    if (status === 'loading') void hydrate();
    else router.replace(status === 'ready' ? '/overview/' : '/login/');
  }, [status, hydrate, router]);
  return <div className="auth-page" aria-busy="true"><div className="skeleton" style={{ width: 220, height: 24 }} /></div>;
}

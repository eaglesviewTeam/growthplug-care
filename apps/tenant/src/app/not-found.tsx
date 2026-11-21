'use client';

import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <h1>Page not found</h1>
        <p className="muted">That page does not exist, or you may not have access to it.</p>
        <Link className="btn primary" href="/overview/">Go to the overview</Link>
      </div>
    </div>
  );
}

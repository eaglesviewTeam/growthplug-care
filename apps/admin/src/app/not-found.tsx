'use client';

import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="auth-page"><div className="auth-card" style={{ textAlign: 'center' }}><h1>Page not found</h1><Link className="btn primary" href="/organisations/">Go to organisations</Link></div></div>
  );
}

'use client';

import { useEffect } from 'react';

/** Never renders error.message: it can carry internals. The digest lets support find the log. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="card" style={{ margin: '2rem auto', maxWidth: 520, textAlign: 'center' }}>
      <h2>Something went wrong</h2>
      <p className="muted">Please try again. If it keeps happening, tell support{error.digest ? ` (reference ${error.digest})` : ''}.</p>
      <button type="button" className="btn primary" onClick={reset}>Try again</button>
    </div>
  );
}

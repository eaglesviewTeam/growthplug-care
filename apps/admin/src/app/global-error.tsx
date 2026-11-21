'use client';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  console.error(error);
  return (
    <html lang="en-GB">
      <body style={{ fontFamily: 'system-ui', textAlign: 'center', padding: '4rem 1rem' }}>
        <h1>Something went wrong</h1>
        <p>Please reload the page{error.digest ? ` (reference ${error.digest})` : ''}.</p>
        <button type="button" onClick={reset}>Try again</button>
      </body>
    </html>
  );
}

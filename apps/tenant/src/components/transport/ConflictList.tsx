import type { BookingConflict } from '@growthplug-care/shared-types';

/** Problems stop a booking being confirmed; warnings are things to check. Both are labelled in words. */
export function ConflictList({ conflicts }: { conflicts: BookingConflict[] }) {
  if (!conflicts.length) return null;
  return (
    <ul style={{ margin: '.4rem 0 0', padding: 0, listStyle: 'none' }}>
      {conflicts.map((conflict) => (
        <li key={`${conflict.code}-${conflict.message}`} className={`alert ${conflict.severity === 'BLOCK' ? 'r' : 'a'}`} role="status" style={{ marginBottom: '.4rem' }}>
          <span><strong>{conflict.severity === 'BLOCK' ? 'Problem:' : 'Check:'}</strong> {conflict.message}</span>
        </li>
      ))}
    </ul>
  );
}

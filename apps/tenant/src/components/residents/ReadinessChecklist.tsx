import Link from 'next/link';
import type { ReadinessItem, ResidentReadiness } from '@growthplug-care/shared-types';
import { READINESS_ASSESSMENT_LAUNCH, READINESS_PROFILE_FOCUS } from '../../constants/residents';

/** Where a check that is still to do is put right, or null when it can only be done by hand elsewhere. */
function linkFor(item: ReadinessItem, residentId: string): string | null {
  const residentPage = `/residents/detail/?id=${residentId}`;
  const assessment = READINESS_ASSESSMENT_LAUNCH[item.key];
  // The person comes back to this page when they close the saved assessment.
  if (assessment) return `/care/residents/detail/?id=${residentId}&record=${assessment}&returnTo=${encodeURIComponent(residentPage)}`;
  const focus = READINESS_PROFILE_FOCUS[item.key];
  return focus ? `${residentPage}&focus=${focus}` : null;
}

/**
 * The checks to pass before admission, each marked with words as well as colour. A check that is still to do is a link
 * to the exact form that puts it right, so staff do not have to look for it.
 */
export function ReadinessChecklist({ readiness, residentId, onLeave }: { readiness: ResidentReadiness; residentId: string; onLeave?: () => void }) {
  return (
    <ul className="timeline" aria-label="Admission checks" style={{ marginBottom: 0 }}>
      {readiness.items.map((item) => {
        const href = item.met ? null : linkFor(item, residentId);
        const row = (
          <>
            <span className={`badge ${item.met ? 'g' : 'a'}`}>{item.met ? '✓ Done' : 'Still to do'}</span>
            <div style={{ flex: 1, minWidth: 0 }}>{item.label}</div>
            {href ? <span aria-hidden="true" className="muted">Open →</span> : null}
          </>
        );
        return (
          <li key={item.key} style={href ? { padding: 0 } : undefined}>
            {href
              ? <Link href={href} onClick={onLeave} aria-label={`${item.label}: still to do. Open it`} style={{ display: 'flex', gap: '.8rem', alignItems: 'center', width: '100%', minHeight: 44, padding: '.7rem 0', color: 'inherit', textDecoration: 'none' }}>{row}</Link>
              : row}
          </li>
        );
      })}
    </ul>
  );
}

import Link from 'next/link';
import type { ResidentReadiness } from '@growthplug-care/shared-types';
import { READINESS_ASSESSMENT_LAUNCH } from '../../constants/residents';

/** The checks to pass before admission, each marked with words as well as colour. A check that is an assessment links straight to it. */
export function ReadinessChecklist({ readiness, residentId }: { readiness: ResidentReadiness; residentId: string }) {
  return (
    <ul className="timeline" aria-label="Admission checks" style={{ marginBottom: 0 }}>
      {readiness.items.map((item) => {
        const launch = item.met ? undefined : READINESS_ASSESSMENT_LAUNCH[item.key];
        return (
          <li key={item.key}>
            <span className={`badge ${item.met ? 'g' : 'a'}`}>{item.met ? '✓ Done' : 'Still to do'}</span>
            <div>{item.label}</div>
            {launch ? <Link className="btn small" style={{ marginLeft: 'auto' }} href={`/care/residents/detail/?id=${residentId}&record=${launch.type}`}>{launch.label}</Link> : null}
          </li>
        );
      })}
    </ul>
  );
}

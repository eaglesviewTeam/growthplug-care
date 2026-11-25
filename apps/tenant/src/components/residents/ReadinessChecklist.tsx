import type { ResidentReadiness } from '@growthplug-care/shared-types';

/** The checks to pass before admission, each marked with words as well as colour. */
export function ReadinessChecklist({ readiness }: { readiness: ResidentReadiness }) {
  return (
    <ul className="timeline" aria-label="Admission checks" style={{ marginBottom: 0 }}>
      {readiness.items.map((item) => (
        <li key={item.key}>
          <span className={`badge ${item.met ? 'g' : 'a'}`}>{item.met ? '✓ Done' : 'Still to do'}</span>
          <div>{item.label}</div>
        </li>
      ))}
    </ul>
  );
}

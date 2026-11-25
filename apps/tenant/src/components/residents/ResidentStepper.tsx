import { ADMISSION_STEPS, RESIDENT_STATUS_LABELS, type ResidentStatus } from '@growthplug-care/shared-types';

/** The four steps of an admission, with where this person is marked in words as well as colour. */
export function ResidentStepper({ status }: { status: ResidentStatus }) {
  const lived = ['ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL', 'DISCHARGED', 'DECEASED'].includes(status);
  const current = lived ? ADMISSION_STEPS.length - 1 : ADMISSION_STEPS.indexOf(status as (typeof ADMISSION_STEPS)[number]);
  return (
    <div className="row" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
      <ol className="row" style={{ listStyle: 'none', padding: 0, margin: 0, gap: '.5rem', flexWrap: 'wrap' }} aria-label="Admission progress">
        {ADMISSION_STEPS.map((step, index) => {
          const state = status === 'DECLINED' ? 'not going ahead' : index < current ? 'done' : index === current ? 'current' : 'to do';
          const tone = status === 'DECLINED' ? 'n' : index < current ? 'g' : index === current ? 'b' : 'n';
          return (
            <li key={step} aria-current={index === current && status !== 'DECLINED' ? 'step' : undefined} className={`badge ${tone}`} style={{ minHeight: 32 }}>
              {index < current && status !== 'DECLINED' ? '✓ ' : `${index + 1}. `}{RESIDENT_STATUS_LABELS[step]}
              <span className="sr-only"> ({state})</span>
            </li>
          );
        })}
      </ol>
      {lived && status !== 'ADMITTED' ? <span className="badge a" style={{ minHeight: 32 }}>Now: {RESIDENT_STATUS_LABELS[status]}</span> : null}
      {status === 'DECLINED' ? <span className="badge n" style={{ minHeight: 32 }}>Place declined</span> : null}
    </div>
  );
}

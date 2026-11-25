import { COMPLAINT_STATUSES, COMPLAINT_STATUS_LABELS, type ComplaintStatus } from '@growthplug-care/shared-types';

/** The seven steps in order, with the current one marked in words as well as colour. */
export function ComplaintStepper({ status }: { status: ComplaintStatus }) {
  const current = COMPLAINT_STATUSES.indexOf(status);
  return (
    <ol className="row" style={{ listStyle: 'none', padding: 0, margin: 0, gap: '.5rem', flexWrap: 'wrap' }} aria-label="Complaint progress">
      {COMPLAINT_STATUSES.map((step, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'to do';
        return (
          <li key={step} aria-current={index === current ? 'step' : undefined} className={`badge ${index < current ? 'g' : index === current ? 'b' : 'n'}`} style={{ minHeight: 32 }}>
            {index < current ? '✓ ' : `${index + 1}. `}{COMPLAINT_STATUS_LABELS[step]}
            <span className="sr-only"> ({state})</span>
          </li>
        );
      })}
    </ol>
  );
}

import { WORK_ORDER_STATUS_LABELS, WORK_ORDER_STEPPER_STEPS, type WorkOrderStatus } from '@growthplug-care/shared-types';

/** The main steps in order, with the current one marked in words as well as colour. */
export function WorkOrderStepper({ status }: { status: WorkOrderStatus }) {
  if (status === 'CANCELLED') return <div className="badge n" role="status">Cancelled</div>;
  // Waiting for parts is a pause inside "in progress".
  const current = WORK_ORDER_STEPPER_STEPS.indexOf(status === 'AWAITING_PARTS' ? 'IN_PROGRESS' : status);
  return (
    <ol className="row" style={{ listStyle: 'none', padding: 0, margin: 0, gap: '.5rem', flexWrap: 'wrap' }} aria-label="Job progress">
      {WORK_ORDER_STEPPER_STEPS.map((step, index) => {
        const state = index < current || status === 'VERIFIED' ? 'done' : index === current ? 'current' : 'to do';
        return (
          <li key={step} aria-current={index === current ? 'step' : undefined} className={`badge ${state === 'done' ? 'g' : state === 'current' ? 'b' : 'n'}`} style={{ minHeight: 32 }}>
            {state === 'done' ? '✓ ' : `${index + 1}. `}{WORK_ORDER_STATUS_LABELS[step]}{index === current && status === 'AWAITING_PARTS' ? ' (waiting for parts)' : ''}
            <span className="sr-only"> ({state})</span>
          </li>
        );
      })}
    </ol>
  );
}

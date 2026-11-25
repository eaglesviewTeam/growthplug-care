import type { IncidentStatus } from '@growthplug-care/shared-types';
import { WORKFLOW_STEPS } from '../../constants/incidents';
import styles from './IncidentStepper.module.css';

/** Where the incident is in Reported → Triage → Investigation → Review → Actions → Closed. */
export function IncidentStepper({ status }: { status: IncidentStatus }) {
  const position = WORKFLOW_STEPS.findIndex((step) => step.status === status);
  return (
    <ol className={styles.stepper} aria-label="Progress">
      {WORKFLOW_STEPS.map((step, index) => {
        const state = index < position || status === 'CLOSED' ? styles.done : index === position ? styles.current : '';
        return (
          <li key={step.status} className={`${styles.step} ${state}`} aria-current={index === position ? 'step' : undefined}>
            {step.label}
          </li>
        );
      })}
    </ol>
  );
}

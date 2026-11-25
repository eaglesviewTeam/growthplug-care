import type { ImportStatus } from '@growthplug-care/shared-types';
import { IMPORT_STEPS, IMPORT_STEP_BY_STATUS } from '../../constants/imports';
import styles from './ImportStepper.module.css';

/** Upload → Match columns → Check → Approve → Import → Sign off. */
export function ImportStepper({ status, signedOff }: { status: ImportStatus; signedOff: boolean }) {
  const position = IMPORT_STEP_BY_STATUS[status];
  return (
    <ol className={styles.stepper} aria-label="Progress">
      {IMPORT_STEPS.map((label, index) => {
        const finished = index < position || (signedOff && index === position);
        const state = finished ? styles.done : index === position ? styles.current : '';
        return (
          <li key={label} className={`${styles.step} ${state}`} aria-current={index === position && !signedOff ? 'step' : undefined}>
            {index + 1}. {label}
          </li>
        );
      })}
    </ol>
  );
}

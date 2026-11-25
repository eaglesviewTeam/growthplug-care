import { SAFEGUARDING_STATUSES, type SafeguardingStatus } from '@growthplug-care/shared-types';
import { StatusBadge } from '@growthplug-care/shared-ui';
import { SAFEGUARDING_STATUS_TONES } from '../../constants/safeguarding';

/** The five stages of a case, with where it is now. */
export function CaseStepper({ status }: { status: SafeguardingStatus }) {
  const current = SAFEGUARDING_STATUSES.indexOf(status);
  return (
    <ol className="row" style={{ listStyle: 'none', margin: 0, padding: 0, flexWrap: 'wrap', gap: '.5rem' }} aria-label="Stages of a safeguarding case">
      {SAFEGUARDING_STATUSES.map((step, index) => (
        <li key={step} aria-current={index === current ? 'step' : undefined} style={{ opacity: index > current ? 0.6 : 1 }}>
          <StatusBadge tone={index < current || status === 'CLOSED' ? 'g' : index === current ? 'b' : 'n'}>{index + 1}. {SAFEGUARDING_STATUS_TONES[step].label}</StatusBadge>
        </li>
      ))}
    </ol>
  );
}

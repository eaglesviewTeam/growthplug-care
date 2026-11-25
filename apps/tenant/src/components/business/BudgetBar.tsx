import { formatPounds, type BudgetStatus } from '@growthplug-care/shared-types';
import { StatusFrom } from '@growthplug-care/shared-ui';
import { BUDGET_STATUS_TONES } from '../../constants/business';

interface BudgetBarProps {
  label: string;
  budget: number;
  actual: number;
  status: BudgetStatus;
  percentUsed: number | null;
  forecast?: number | null;
}

/** Spend against budget. The amounts and status are written out beside the bar, so it never relies on colour or length alone. */
export function BudgetBar({ label, budget, actual, status, percentUsed, forecast }: BudgetBarProps) {
  const width = budget > 0 ? Math.min(100, (actual / budget) * 100) : actual > 0 ? 100 : 0;
  const barClass = status === 'OVER' ? 'bar r' : status === 'WATCH' ? 'bar a' : 'bar';
  return (
    <li>
      <div className="row between" style={{ flexWrap: 'wrap', gap: '.4rem' }}>
        <strong>{label}</strong>
        <StatusFrom map={BUDGET_STATUS_TONES} value={status} />
      </div>
      <div className={barClass} role="img" aria-label={`${label}: ${formatPounds(actual)} spent of a ${formatPounds(budget)} budget${percentUsed === null ? '' : `, ${percentUsed} percent`}`}><i style={{ width: `${Math.max(width, actual > 0 ? 2 : 0)}%` }} /></div>
      <div className="cell-sub">
        {formatPounds(actual)} of {formatPounds(budget)}{percentUsed === null ? '' : ` (${percentUsed}%)`}
        {budget - actual < 0 ? ` · over by ${formatPounds(actual - budget)}` : ` · ${formatPounds(budget - actual)} left`}
        {forecast != null ? ` · heading for ${formatPounds(forecast)} by year end` : ''}
      </div>
    </li>
  );
}

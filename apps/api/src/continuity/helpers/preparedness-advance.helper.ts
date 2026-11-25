import type { CheckOutcome } from '@growthplug-care/shared-types';
import { RETEST_DAYS_AFTER_FAIL } from '../constants/continuity.constants';
import type { CheckAdvance, CheckFacts } from '../interfaces/continuity-row.interface';
import { addDays } from './continuity-due.helper';

/**
 * After a result is recorded the check is next due one frequency later. A failed check is
 * repeated sooner (never later than its normal frequency) so the problem is seen to be fixed.
 */
export function advanceCheck(check: CheckFacts, performedAt: Date, outcome: CheckOutcome): CheckAdvance {
  const days = outcome === 'FAIL' ? Math.min(check.frequencyDays, RETEST_DAYS_AFTER_FAIL) : check.frequencyDays;
  return { lastCompletedAt: performedAt, nextDueAt: addDays(performedAt, days) };
}

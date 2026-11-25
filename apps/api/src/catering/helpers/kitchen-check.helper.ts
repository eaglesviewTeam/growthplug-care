import { KITCHEN_CHECK_LABELS, KITCHEN_TEMPERATURE_LIMITS, TEMPERATURE_CHECK_TYPES, type KitchenCheckType } from '@growthplug-care/shared-types';
import { CLOSING_DUE_HOUR_UTC } from '../constants/catering.constants';
import type { KitchenCheckEvaluation } from '../interfaces/catering.interface';

/**
 * Pass or fail for a kitchen check. The three thermometer checks are decided by the reading alone: a fridge
 * between 0 and 5 °C, a freezer at -18 °C or colder, hot food held at 63 °C or hotter. The rest are the
 * person's own judgement and default to a pass.
 */
export function evaluateKitchenCheck(type: KitchenCheckType, value: number | null | undefined, passedInput?: boolean): KitchenCheckEvaluation {
  if (!TEMPERATURE_CHECK_TYPES.includes(type)) return { passed: passedInput ?? true, valueRequired: false, reason: null };
  if (value === null || value === undefined || Number.isNaN(value)) return { passed: false, valueRequired: true, reason: null };
  const limits = KITCHEN_TEMPERATURE_LIMITS[type as keyof typeof KITCHEN_TEMPERATURE_LIMITS] as { min?: number; max?: number };
  const label = KITCHEN_CHECK_LABELS[type];
  if (limits.min !== undefined && value < limits.min) return { passed: false, valueRequired: true, reason: `${label} of ${value}°C is below the ${limits.min}°C limit` };
  if (limits.max !== undefined && value > limits.max) return { passed: false, valueRequired: true, reason: `${label} of ${value}°C is above the ${limits.max}°C limit` };
  return { passed: true, valueRequired: true, reason: null };
}

/** True once it is late enough in the day that a closing check should have been recorded. */
export function closingIsDue(now: Date): boolean {
  return now.getUTCHours() >= CLOSING_DUE_HOUR_UTC;
}

/** Which of the daily opening and closing checks are missing. Closing is only asked for when `includeClosing`. */
export function missingDailyChecks(recorded: KitchenCheckType[], includeClosing: boolean): Array<'OPENING' | 'CLOSING'> {
  const missing: Array<'OPENING' | 'CLOSING'> = [];
  if (!recorded.includes('OPENING')) missing.push('OPENING');
  if (includeClosing && !recorded.includes('CLOSING')) missing.push('CLOSING');
  return missing;
}

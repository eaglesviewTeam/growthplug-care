import { OBSERVATION_UNITS, VITAL_UNITS, type ObservationType } from '@growthplug-care/shared-types';
import { FUTURE_TOLERANCE_MINUTES, LOW_FLUID, MAXIMUM_BACKDATE_HOURS, REPOSITIONING_INTERVAL_HOURS, VALUE_LIMITS, VITAL_FLAG_LIMITS, WEIGHT_LOSS_FLAG } from '../constants/care.constants';
import { REPOSITIONING_POSITIONS } from '@growthplug-care/shared-types';

const DAY = 86_400_000;
const HOUR = 3_600_000;

export interface ObservationEntryInput {
  type: ObservationType;
  unit?: string | null;
  valueNumber?: number | null;
  valueSecondary?: number | null;
  valueText?: string | null;
  note?: string | null;
}

export interface WeightReading {
  value: number;
  at: Date;
}

export interface FlagContext {
  /** Fluid recorded for the same day, including this entry. */
  fluidTotalToday?: number;
  recordedAt: Date;
  /** Earlier weights for the same resident. */
  weightHistory?: WeightReading[];
}

export interface FlagResult {
  isFlagged: boolean;
  flagReason: string | null;
}

const within = (value: number, limits: { min: number; max: number }) => value >= limits.min && value <= limits.max;

/** The unit an entry is stored with: fixed for most types, chosen for vitals. */
export function unitFor(entry: Pick<ObservationEntryInput, 'type' | 'unit'>): string | null {
  if (entry.type === 'VITALS') return entry.unit ?? null;
  return OBSERVATION_UNITS[entry.type] ?? null;
}

/** What is wrong with a reading, or null when it can be saved. Out-of-range values are typing mistakes, not clinical findings. */
export function validateObservationEntry(entry: ObservationEntryInput): string | null {
  const { type, valueNumber, valueSecondary, valueText } = entry;
  const needNumber = (limits: { min: number; max: number }, label: string) =>
    valueNumber === null || valueNumber === undefined || !Number.isFinite(valueNumber) || !within(valueNumber, limits) ? `${label} must be between ${limits.min} and ${limits.max}.` : null;
  switch (type) {
    case 'VITALS': {
      if (!entry.unit || !(VITAL_UNITS as readonly string[]).includes(entry.unit)) return 'Choose which vital sign this is.';
      if (entry.unit === 'mmHg') {
        const systolic = needNumber(VALUE_LIMITS.systolic, 'The top blood pressure number');
        if (systolic) return systolic;
        if (valueSecondary === null || valueSecondary === undefined || !within(valueSecondary, VALUE_LIMITS.diastolic)) return `The bottom blood pressure number must be between ${VALUE_LIMITS.diastolic.min} and ${VALUE_LIMITS.diastolic.max}.`;
        return (valueNumber as number) > valueSecondary ? null : 'The top blood pressure number must be higher than the bottom one.';
      }
      if (entry.unit === 'bpm') return needNumber(VALUE_LIMITS.pulse, 'Pulse');
      if (entry.unit === '°C') return needNumber(VALUE_LIMITS.temperature, 'Temperature');
      if (entry.unit === '%') return needNumber(VALUE_LIMITS.oxygen, 'Oxygen level');
      return needNumber(VALUE_LIMITS.breathing, 'Breathing rate');
    }
    case 'WEIGHT':
      return needNumber(VALUE_LIMITS.weight, 'Weight');
    case 'FLUID_INTAKE':
      return needNumber(VALUE_LIMITS.fluid, 'Fluid');
    case 'FOOD_INTAKE':
      return needNumber(VALUE_LIMITS.food, 'The amount eaten');
    case 'BLOOD_GLUCOSE':
      return needNumber(VALUE_LIMITS.glucose, 'Blood glucose');
    case 'MOOD':
      return needNumber(VALUE_LIMITS.mood, 'Mood') ?? (Number.isInteger(valueNumber) ? null : 'Mood must be a whole number from 1 to 5.');
    case 'BOWEL':
      return needNumber(VALUE_LIMITS.bowel, 'The bowel chart type') ?? (Number.isInteger(valueNumber) ? null : 'The bowel chart type must be a whole number.');
    case 'REPOSITIONING':
      return valueText && (REPOSITIONING_POSITIONS as readonly string[]).includes(valueText) ? null : 'Choose the position the person was moved to.';
    default:
      return valueText?.trim() ? null : 'Write what you observed.';
  }
}

/** Whether a recording time is acceptable: not in the future, not older than the back-dating limit. */
export function recordedAtProblem(recordedAt: Date, now: Date): string | null {
  if (Number.isNaN(recordedAt.getTime())) return 'The time is not valid.';
  if (recordedAt.getTime() > now.getTime() + FUTURE_TOLERANCE_MINUTES * 60_000) return 'The time cannot be in the future.';
  if (now.getTime() - recordedAt.getTime() > MAXIMUM_BACKDATE_HOURS * HOUR) return `Entries can be written up to ${MAXIMUM_BACKDATE_HOURS} hours after the event.`;
  return null;
}

export interface WeightLoss {
  percent30: number | null;
  percent6m: number | null;
}

/** Percent lost against the earliest weight in each window. Null when there is no earlier weight in that window. */
export function weightLossPercent(current: WeightReading, history: WeightReading[]): WeightLoss {
  const against = (days: number): number | null => {
    const earlier = history.filter((entry) => entry.at < current.at && current.at.getTime() - entry.at.getTime() <= days * DAY).sort((a, b) => a.at.getTime() - b.at.getTime());
    if (!earlier.length || earlier[0].value <= 0) return null;
    const percent = ((earlier[0].value - current.value) / earlier[0].value) * 100;
    return Math.round(percent * 10) / 10;
  };
  return { percent30: against(WEIGHT_LOSS_FLAG.thirtyDays), percent6m: against(WEIGHT_LOSS_FLAG.sixMonthDays) };
}

export function weightLossReason(loss: WeightLoss): string | null {
  if (loss.percent30 !== null && loss.percent30 >= WEIGHT_LOSS_FLAG.thirtyDayPercent) return `Weight is down ${loss.percent30}% in 30 days.`;
  if (loss.percent6m !== null && loss.percent6m >= WEIGHT_LOSS_FLAG.sixMonthPercent) return `Weight is down ${loss.percent6m}% in 6 months.`;
  return null;
}

/** True once the evening has started and the day's fluid is under the daily minimum. */
export function isLowFluid(totalMillilitres: number, recordedAt: Date): boolean {
  return recordedAt.getUTCHours() >= LOW_FLUID.judgedFromHour && totalMillilitres < LOW_FLUID.dailyMillilitres;
}

/** Hours since the last repositioning, and whether that is longer than the interval. A resident never repositioned counts as overdue. */
export function repositioningGap(lastAt: Date | null, now: Date, intervalHours: number = REPOSITIONING_INTERVAL_HOURS): { overdue: boolean; hours: number | null } {
  if (!lastAt) return { overdue: true, hours: null };
  const hours = (now.getTime() - lastAt.getTime()) / HOUR;
  return { overdue: hours > intervalHours, hours: Math.round(hours * 10) / 10 };
}

/** Decides whether a reading is flagged for a clinical lead. These are prompts, not diagnoses. */
export function flagObservation(entry: ObservationEntryInput, context: FlagContext): FlagResult {
  const none: FlagResult = { isFlagged: false, flagReason: null };
  const flag = (reason: string): FlagResult => ({ isFlagged: true, flagReason: reason });
  const value = entry.valueNumber ?? null;
  const outside = (reading: number, limits: { low?: number; high?: number }) => (limits.low !== undefined && reading < limits.low) || (limits.high !== undefined && reading > limits.high);
  switch (entry.type) {
    case 'VITALS': {
      if (value === null) return none;
      if (entry.unit === 'mmHg') {
        const secondary = entry.valueSecondary ?? null;
        if (outside(value, VITAL_FLAG_LIMITS.systolic) || (secondary !== null && outside(secondary, VITAL_FLAG_LIMITS.diastolic))) return flag(`Blood pressure ${value}/${secondary ?? '?'} is outside the usual range.`);
      }
      if (entry.unit === 'bpm' && outside(value, VITAL_FLAG_LIMITS.pulse)) return flag(`Pulse ${value} is outside the usual range.`);
      if (entry.unit === '°C' && outside(value, VITAL_FLAG_LIMITS.temperature)) return flag(`Temperature ${value}°C is outside the usual range.`);
      if (entry.unit === '%' && outside(value, VITAL_FLAG_LIMITS.oxygen)) return flag(`Oxygen level ${value}% is low.`);
      if (entry.unit === 'breaths/min' && outside(value, VITAL_FLAG_LIMITS.breathing)) return flag(`Breathing rate ${value} is outside the usual range.`);
      return none;
    }
    case 'BLOOD_GLUCOSE':
      return value !== null && outside(value, VITAL_FLAG_LIMITS.glucose) ? flag(`Blood glucose ${value} mmol/L is outside the usual range.`) : none;
    case 'WEIGHT': {
      if (value === null) return none;
      const reason = weightLossReason(weightLossPercent({ value, at: context.recordedAt }, context.weightHistory ?? []));
      return reason ? flag(reason) : none;
    }
    case 'FLUID_INTAKE':
      return context.fluidTotalToday !== undefined && isLowFluid(context.fluidTotalToday, context.recordedAt) ? flag(`Fluid so far today is ${context.fluidTotalToday} ml, which is low.`) : none;
    default:
      return none;
  }
}

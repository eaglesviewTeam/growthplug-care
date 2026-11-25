import type { RiskLevel } from '@growthplug-care/shared-types';
import { OWNER_LOAD_BAD, PROXIMITY_WINDOW_DAYS, SLIPPAGE_WEIGHTS } from '../constants/insight.constants';
import { severityForProbability } from './compliance-prediction.helper';

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const round = (value: number) => Math.round(value * 100) / 100;

export interface SlippageInput {
  daysToDue: number;
  /** How much of the time between start and due date has passed, 0 to 1. */
  elapsedFraction: number;
  /** How much of the work is done, 0 to 1. */
  progressFraction: number;
  hasOwner: boolean;
  /** Open items the owner already has. */
  ownerOpenItems: number;
  priority: RiskLevel;
}

export interface SlippagePrediction {
  probability: number;
  severity: RiskLevel | null;
  reasons: string[];
}

const PRIORITY_CONCERN: Record<RiskLevel, number> = { LOW: 0, MEDIUM: 0.33, HIGH: 0.66, CRITICAL: 1 };

/**
 * How likely an action or audit is to miss its due date: how close it is, how far behind the plan the work is,
 * whether anyone owns it, how loaded the owner is, and how important it is (weights in SLIPPAGE_WEIGHTS).
 */
export function predictSlippage(input: SlippageInput): SlippagePrediction {
  const proximity = input.daysToDue <= 0 ? 1 : clamp(1 - input.daysToDue / PROXIMITY_WINDOW_DAYS);
  const behind = clamp(input.elapsedFraction - input.progressFraction);
  const parts = {
    dueProximity: proximity,
    behindPlan: behind,
    unowned: input.hasOwner ? 0 : 1,
    ownerLoad: clamp(input.ownerOpenItems / OWNER_LOAD_BAD),
    priority: PRIORITY_CONCERN[input.priority],
  };
  const probability = round(Object.entries(parts).reduce((sum, [key, value]) => sum + value * SLIPPAGE_WEIGHTS[key as keyof typeof SLIPPAGE_WEIGHTS], 0));
  const reasons: string[] = [];
  if (input.daysToDue <= 0) reasons.push('already past its due date');
  else if (proximity > 0.5) reasons.push(`due in ${Math.round(input.daysToDue)} day(s)`);
  if (behind >= 0.25) reasons.push(`about ${Math.round(behind * 100)}% behind where it should be`);
  if (!input.hasOwner) reasons.push('nobody owns it yet');
  if (parts.ownerLoad >= 0.75) reasons.push(`its owner already has ${input.ownerOpenItems} open items`);
  return { probability, severity: severityForProbability(probability), reasons };
}

import type { BudgetStatus, FinanceFigures } from '@growthplug-care/shared-types';
import { fromPence } from '@growthplug-care/shared-types';
import { BUDGET_WATCH_PERCENT } from '../constants/business.constants';

/** On track under 90% of the budget, a watch from 90% to 100%, over once it is passed. No budget and any spend is over. */
export function budgetStatus(budgetPence: number, actualPence: number): BudgetStatus {
  if (budgetPence <= 0) return actualPence > 0 ? 'OVER' : 'ON_TRACK';
  if (actualPence > budgetPence) return 'OVER';
  if ((actualPence / budgetPence) * 100 >= BUDGET_WATCH_PERCENT) return 'WATCH';
  return 'ON_TRACK';
}

/** Budget minus actual, so a negative number is an overspend. */
export function variancePence(budgetPence: number, actualPence: number): number {
  return budgetPence - actualPence;
}

/** Share of the budget used, to one decimal place; null when there is no budget to measure against. */
export function percentUsed(budgetPence: number, actualPence: number): number | null {
  if (budgetPence <= 0) return null;
  return Math.round((actualPence / budgetPence) * 1000) / 10;
}

export function toFigures(budgetPence: number, actualPence: number, forecastPence: number | null): FinanceFigures {
  return {
    budget: fromPence(budgetPence),
    actual: fromPence(actualPence),
    variance: fromPence(variancePence(budgetPence, actualPence)),
    percentUsed: percentUsed(budgetPence, actualPence),
    status: budgetStatus(budgetPence, actualPence),
    forecast: forecastPence === null ? null : fromPence(forecastPence),
    forecastStatus: forecastPence === null ? null : budgetStatus(budgetPence, forecastPence),
  };
}

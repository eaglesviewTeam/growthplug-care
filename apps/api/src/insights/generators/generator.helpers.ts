import type { InsightReference, RiskLevel } from '@growthplug-care/shared-types';
import { DAY_MS, SEVERITY_ORDER } from '../constants/insight.constants';

export const startOfToday = (now = new Date()): Date => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
export const daysBetween = (from: Date, to: Date): number => (to.getTime() - from.getTime()) / DAY_MS;
export const reference = (type: string, id: string, label: string, title: string, link: string): InsightReference => ({ type, id, reference: label, title, link });
export const worseOf = (left: RiskLevel, right: RiskLevel): RiskLevel => (SEVERITY_ORDER[left] >= SEVERITY_ORDER[right] ? left : right);
export const percent = (value: number): number => Math.round(value * 100);

/** Groups rows by a key, keeping insertion order. */
export function groupBy<T>(rows: T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

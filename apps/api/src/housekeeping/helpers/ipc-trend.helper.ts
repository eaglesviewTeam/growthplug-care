import type { IpcTrendPoint } from '@growthplug-care/shared-types';

export interface TrendAudit {
  auditedAt: Date;
  handHygieneScore: number | null;
  ppeScore: number | null;
  environmentScore: number | null;
  overallScore: number | null;
}

const monthKey = (date: Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
const average = (values: Array<number | null>): number | null => {
  const present = values.filter((value): value is number => value !== null);
  return present.length ? Math.round((present.reduce((sum, value) => sum + value, 0) / present.length) * 10) / 10 : null;
};

/** The overall score is the average of whichever of the three scores were given. */
export function overallScore(scores: Array<number | null | undefined>): number | null {
  const present = scores.filter((value): value is number => typeof value === 'number');
  return present.length ? Math.round(present.reduce((sum, value) => sum + value, 0) / present.length) : null;
}

/** One point for each of the last `months` months, oldest first, including months with no audit. */
export function bucketIpcTrend(audits: TrendAudit[], months: number, now = new Date()): IpcTrendPoint[] {
  const keys: string[] = [];
  for (let offset = months - 1; offset >= 0; offset--) keys.push(monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1))));
  return keys.map((month) => {
    const inMonth = audits.filter((audit) => monthKey(audit.auditedAt) === month);
    return {
      month,
      overall: average(inMonth.map((audit) => audit.overallScore)),
      handHygiene: average(inMonth.map((audit) => audit.handHygieneScore)),
      ppe: average(inMonth.map((audit) => audit.ppeScore)),
      environment: average(inMonth.map((audit) => audit.environmentScore)),
      audits: inMonth.length,
    };
  });
}

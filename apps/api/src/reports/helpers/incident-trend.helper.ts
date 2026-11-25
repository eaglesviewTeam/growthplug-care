export interface TrendItem {
  at: Date;
  severity: string;
  category: string;
}

export interface TrendBucket {
  month: string;
  total: number;
  bySeverity: Record<string, number>;
  byCategory: Record<string, number>;
}

export const monthKey = (date: Date): string => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;

/** Every month from the first to the last, so a quiet month shows as zero rather than vanishing. */
export function monthsBetween(from: Date, to: Date): string[] {
  const months: string[] = [];
  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
  const end = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 1);
  while (cursor.getTime() <= end) {
    months.push(monthKey(cursor));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return months;
}

/** Counts items per month, with severity and category breakdowns, over a fixed run of months. */
export function bucketByMonth(items: TrendItem[], months: string[], severities: readonly string[]): TrendBucket[] {
  const buckets = new Map<string, TrendBucket>(months.map((month) => [month, { month, total: 0, bySeverity: Object.fromEntries(severities.map((level) => [level, 0])), byCategory: {} }]));
  for (const item of items) {
    const bucket = buckets.get(monthKey(item.at));
    if (!bucket) continue;
    bucket.total += 1;
    bucket.bySeverity[item.severity] = (bucket.bySeverity[item.severity] ?? 0) + 1;
    bucket.byCategory[item.category] = (bucket.byCategory[item.category] ?? 0) + 1;
  }
  return [...buckets.values()];
}

/** The category with the most items in a bucket; ties go to the first alphabetically. */
export function topCategory(bucket: TrendBucket): string | null {
  const entries = Object.entries(bucket.byCategory).sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]));
  return entries[0]?.[0] ?? null;
}

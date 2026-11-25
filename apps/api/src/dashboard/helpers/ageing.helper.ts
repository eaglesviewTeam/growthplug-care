import { AGEING_BUCKET_LABELS, AGEING_BUCKET_STARTS, DAY_MILLISECONDS } from '../constants/dashboard.constants';

/** Whole days a due date is past `today`, counted from midnight to midnight; 0 or less means not overdue. */
export function daysOverdue(dueDate: Date, today: Date): number {
  const due = Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate());
  const now = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.floor((now - due) / DAY_MILLISECONDS);
}

/** The bucket index for a number of days overdue, or null when it is not overdue. */
export function ageingBucket(days: number): number | null {
  if (days < AGEING_BUCKET_STARTS[0]) return null;
  let bucket = 0;
  AGEING_BUCKET_STARTS.forEach((start, index) => {
    if (days >= start) bucket = index;
  });
  return bucket;
}

/** Counts overdue items per home per bucket; items that are not overdue are ignored. */
export function bucketOverdue(items: Array<{ careHomeId: string; dueDate: Date }>, today: Date): { totals: number[]; byHome: Map<string, number[]> } {
  const empty = () => AGEING_BUCKET_LABELS.map(() => 0);
  const totals = empty();
  const byHome = new Map<string, number[]>();
  for (const item of items) {
    const bucket = ageingBucket(daysOverdue(item.dueDate, today));
    if (bucket === null) continue;
    totals[bucket] += 1;
    const counts = byHome.get(item.careHomeId) ?? empty();
    counts[bucket] += 1;
    byHome.set(item.careHomeId, counts);
  }
  return { totals, byHome };
}

export type ReviewFrequency =
  | 'DAILY'
  | 'WEEKLY'
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'ANNUALLY'
  | 'AD_HOC';

/** The date a recurring review next falls due, or null for ad hoc requirements. */
export function nextReviewDate(from: Date, frequency: ReviewFrequency): Date | null {
  const next = new Date(from);
  switch (frequency) {
    case 'DAILY':
      next.setUTCDate(next.getUTCDate() + 1);
      return next;
    case 'WEEKLY':
      next.setUTCDate(next.getUTCDate() + 7);
      return next;
    case 'MONTHLY':
      return addMonths(next, 1);
    case 'QUARTERLY':
      return addMonths(next, 3);
    case 'ANNUALLY':
      return addMonths(next, 12);
    default:
      return null;
  }
}

/** Keeps month-end dates in range: 31 Jan + 1 month is 28/29 Feb, not 3 March. */
function addMonths(date: Date, months: number): Date {
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date;
}

export function startOfUtcDay(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

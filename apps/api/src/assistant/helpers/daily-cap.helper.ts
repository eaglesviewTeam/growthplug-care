export function startOfUtcDay(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function remainingQuestions(askedToday: number, dailyCap: number): number {
  return Math.max(0, dailyCap - askedToday);
}

export function isOverDailyCap(askedToday: number, dailyCap: number): boolean {
  return askedToday >= dailyCap;
}

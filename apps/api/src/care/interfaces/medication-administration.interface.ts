/** How long either side of the due time a dose may be given, and when it counts as missed. */
export interface DoseWindow {
  beforeMinutes: number;
  afterMinutes: number;
  missedAfterMinutes: number;
}

export interface PrnCheckInput {
  now: Date;
  previousGivenAt: Date[];
  minGapMinutes: number | null;
  maxPerDay: number | null;
}

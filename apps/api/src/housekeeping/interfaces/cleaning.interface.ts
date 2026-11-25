import type { CleaningChecklistItem, CleaningCheckResultItem, CleaningResult } from '@growthplug-care/shared-types';

export interface CleaningAnswer {
  itemId: string;
  result: CleaningResult;
  note?: string | null;
}

export interface CleaningScore {
  /** Null when nothing was scored, for example when every line is not applicable. */
  score: number | null;
  passed: boolean;
  failedCritical: string[];
}

export interface StoredChecklist {
  items: CleaningChecklistItem[];
}

export type { CleaningCheckResultItem };

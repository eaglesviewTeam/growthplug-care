import { BadRequestException } from '@nestjs/common';
import type { CleaningChecklistItem, CleaningCheckResultItem } from '@growthplug-care/shared-types';
import { CLEANING_PASS_MARK } from '../constants/housekeeping.constants';
import type { CleaningAnswer, CleaningScore } from '../interfaces/cleaning.interface';

/** Gives each submitted line a stable id so answers can be matched back to it. */
export function normaliseChecklist(items: Array<{ label: string; critical?: boolean }>): CleaningChecklistItem[] {
  return items.map((item, index) => ({ id: `item-${index + 1}`, label: item.label.trim(), critical: item.critical === true }));
}

/** The blank answer sheet a check starts with. */
export function blankResults(checklist: CleaningChecklistItem[]): CleaningCheckResultItem[] {
  return checklist.map((item) => ({ ...item, result: null, note: null }));
}

/**
 * Score is the share of answered lines that passed. Lines marked not applicable are left out.
 * A check passes at the pass mark or above, and never when a critical line failed.
 */
export function scoreCheck(results: Array<Pick<CleaningCheckResultItem, 'id' | 'label' | 'critical' | 'result'>>, passMark = CLEANING_PASS_MARK): CleaningScore {
  const scored = results.filter((item) => item.result === 'PASS' || item.result === 'FAIL');
  const failedCritical = results.filter((item) => item.critical && item.result === 'FAIL').map((item) => item.label);
  if (!scored.length) return { score: null, passed: false, failedCritical };
  const passes = scored.filter((item) => item.result === 'PASS').length;
  const score = Math.round((passes / scored.length) * 100);
  return { score, passed: score >= passMark && failedCritical.length === 0, failedCritical };
}

/**
 * Merges a person's answers into the stored sheet. Every line must be answered, every answer must belong
 * to the check, and a failed line needs a note saying what was wrong.
 */
export function applyAnswers(stored: CleaningCheckResultItem[], answers: CleaningAnswer[]): CleaningCheckResultItem[] {
  const byId = new Map(answers.map((answer) => [answer.itemId, answer]));
  if (byId.size !== answers.length) throw new BadRequestException('Each line can only be answered once.');
  const known = new Set(stored.map((item) => item.id));
  for (const answer of answers) if (!known.has(answer.itemId)) throw new BadRequestException('An answer does not belong to this check.');
  return stored.map((item) => {
    const answer = byId.get(item.id);
    if (!answer) throw new BadRequestException(`Answer every line. “${item.label}” has no answer.`);
    const note = answer.note?.trim() || null;
    if (answer.result === 'FAIL' && !note) throw new BadRequestException(`Say what was wrong with “${item.label}”.`);
    return { ...item, result: answer.result, note };
  });
}

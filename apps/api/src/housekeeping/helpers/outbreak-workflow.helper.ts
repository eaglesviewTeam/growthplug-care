import { ConflictException } from '@nestjs/common';
import type { OutbreakStatus } from '@growthplug-care/shared-types';

/**
 * Where an outbreak can go next. A suspected outbreak can be ruled out (closed) straight away, and a
 * contained one can flare up again and go back to confirmed.
 */
export const OUTBREAK_TRANSITIONS: Record<OutbreakStatus, OutbreakStatus[]> = {
  SUSPECTED: ['CONFIRMED', 'CLOSED'],
  CONFIRMED: ['CONTAINED'],
  CONTAINED: ['CONFIRMED', 'CLOSED'],
  CLOSED: [],
};

export interface TransitionInput {
  from: OutbreakStatus;
  to: OutbreakStatus;
  controlMeasures: string | null;
  closureNotes: string | null;
  lessonsLearned: string | null;
}

export function nextStatuses(from: OutbreakStatus): OutbreakStatus[] {
  return OUTBREAK_TRANSITIONS[from];
}

/**
 * Throws a 409 saying what is missing. Containing an outbreak needs the control measures that did it.
 * Closing needs closure notes, and lessons learned too unless it was only ever suspected and then ruled out.
 */
export function assertTransition(input: TransitionInput): void {
  if (!OUTBREAK_TRANSITIONS[input.from].includes(input.to)) {
    throw new ConflictException(input.from === 'CLOSED' ? 'This outbreak is closed.' : `An outbreak that is ${input.from.toLowerCase()} cannot move to ${input.to.toLowerCase()}.`);
  }
  if (input.to === 'CONTAINED' && !input.controlMeasures?.trim()) throw new ConflictException('Record the control measures in place before marking the outbreak contained.');
  if (input.to === 'CLOSED') {
    if (!input.closureNotes?.trim()) throw new ConflictException('Write closure notes before closing the outbreak.');
    if (input.from !== 'SUSPECTED' && !input.lessonsLearned?.trim()) throw new ConflictException('Record the lessons learned before closing the outbreak.');
  }
}

/** True from confirmation until the report to the authority is recorded. */
export function authorityReportingExpected(status: OutbreakStatus, reportedToAuthorityAt: Date | null): boolean {
  return (status === 'CONFIRMED' || status === 'CONTAINED') && !reportedToAuthorityAt;
}

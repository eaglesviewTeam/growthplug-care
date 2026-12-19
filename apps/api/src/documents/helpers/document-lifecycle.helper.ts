import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { DocumentDateState, DocumentStatus } from '@growthplug-care/shared-types';
import { DAY_MILLISECONDS, DOCUMENT_DATE_SOON_DAYS } from '../constants/document.constants';
import type { VersionStateSubject } from '../interfaces/document-row.interface';

export type VersionAction = 'submit' | 'approve' | 'reject' | 'publish';

/** The status a version must be in for each step, and the status it moves to. */
export const VERSION_TRANSITIONS: Record<VersionAction, { from: DocumentStatus; to: DocumentStatus }> = {
  submit: { from: 'DRAFT', to: 'SUBMITTED' },
  approve: { from: 'SUBMITTED', to: 'APPROVED' },
  reject: { from: 'SUBMITTED', to: 'DRAFT' },
  publish: { from: 'APPROVED', to: 'PUBLISHED' },
};

const WORDS: Record<VersionAction, string> = {
  submit: 'submitted for approval',
  approve: 'approved',
  reject: 'sent back',
  publish: 'published',
};

/**
 * Throws unless the step is allowed from the version's current status. Approval and rejection must come
 * from someone other than the person who submitted it, unless the actor is an organisation administrator
 * (a single-administrator organisation could otherwise never publish anything).
 */
export function assertVersionTransition(action: VersionAction, version: VersionStateSubject, actorId: string, actorIsAdministrator = false): DocumentStatus {
  const rule = VERSION_TRANSITIONS[action];
  if (version.status !== rule.from) {
    throw new ConflictException(`Only a version that is ${rule.from.toLowerCase()} can be ${WORDS[action]}.`);
  }
  if ((action === 'approve' || action === 'reject') && version.submittedById === actorId && !actorIsAdministrator) {
    throw new ForbiddenException('A document must be approved by someone other than the person who submitted it.');
  }
  return rule.to;
}

/** A file can only be added or replaced while the version is still a draft. */
export function assertVersionEditable(version: VersionStateSubject): void {
  if (version.status !== 'DRAFT') throw new BadRequestException('Only a draft version can be changed. Add a new version instead.');
}

/** Whether a new version may be started: only when none is waiting in the approval pipeline. */
export function canStartNewVersion(versionStatuses: DocumentStatus[]): boolean {
  return !versionStatuses.some((status) => status === 'DRAFT' || status === 'SUBMITTED' || status === 'APPROVED');
}

/** Compares a date to today: past, within the "soon" window, comfortably ahead, or not set. */
export function dateState(date: Date | null | undefined, today: Date, soonDays = DOCUMENT_DATE_SOON_DAYS): DocumentDateState {
  if (!date) return 'NONE';
  const difference = date.getTime() - today.getTime();
  if (difference < 0) return 'PAST';
  if (difference <= soonDays * DAY_MILLISECONDS) return 'SOON';
  return 'OK';
}

/** The next review date from a published date and the document's review cycle, or null with no cycle. */
export function nextReviewDate(from: Date, frequencyMonths: number | null | undefined): Date | null {
  if (!frequencyMonths) return null;
  const next = new Date(from);
  next.setUTCMonth(next.getUTCMonth() + frequencyMonths);
  return next;
}

/** The label for the next version: 1.0 → 1.1 (minor) or 2.0 (major). */
export function nextVersionLabel(previousLabel: string | null, majorChange: boolean): string {
  const match = previousLabel?.match(/^(\d+)\.(\d+)$/);
  if (!match) return '1.0';
  const major = Number(match[1]);
  const minor = Number(match[2]);
  return majorChange ? `${major + 1}.0` : `${major}.${minor + 1}`;
}

/** What the daily sweep should do with a published version, given its dates. */
export function sweepOutcome(version: { status: DocumentStatus; reviewDate: Date | null; expiryDate: Date | null }, today: Date): { reviewDue: boolean; expired: boolean } {
  const live = version.status === 'PUBLISHED' || version.status === 'REVIEW_DUE';
  return {
    reviewDue: version.status === 'PUBLISHED' && !!version.reviewDate && version.reviewDate.getTime() < today.getTime(),
    expired: live && !!version.expiryDate && version.expiryDate.getTime() < today.getTime(),
  };
}

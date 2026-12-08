import type { CarePlanStatus } from '@growthplug-care/shared-types';
import { DEFAULT_REVIEW_DAYS, MAXIMUM_REVIEW_DAYS } from '../constants/care.constants';
import type { CarePlanDomain } from '@growthplug-care/shared-types';

const DAY = 86_400_000;

/** The moves a plan can make. Approval is the only way to ACTIVE; a review (or the daily sweep) moves between ACTIVE and UNDER_REVIEW. */
export const PLAN_TRANSITIONS: Record<CarePlanStatus, CarePlanStatus[]> = {
  DRAFT: ['ACTIVE', 'ARCHIVED'],
  ACTIVE: ['UNDER_REVIEW', 'ARCHIVED'],
  UNDER_REVIEW: ['ACTIVE', 'ARCHIVED'],
  ARCHIVED: [],
};

export function canMovePlan(from: CarePlanStatus, to: CarePlanStatus): boolean {
  return PLAN_TRANSITIONS[from].includes(to);
}

/** Why a draft cannot be approved by this person, or null when it can. */
export function approvalBlocker(plan: { status: CarePlanStatus; authorId: string }, approverId: string, selfApprovalAllowed = false): string | null {
  if (plan.status !== 'DRAFT') return 'Only a draft can be approved.';
  if (plan.authorId === approverId && !selfApprovalAllowed) return 'A different person must approve this plan: you wrote it.';
  return null;
}

/** Editing is only for a draft. A plan in use is changed by writing a new version. */
export function editBlocker(plan: { status: CarePlanStatus }): string | null {
  return plan.status === 'DRAFT' ? null : 'Only a draft can be edited. Write a new version to change a plan that is in use.';
}

/** A new version can be started from a plan that is in use and has no newer draft already. */
export function newVersionBlocker(plan: { status: CarePlanStatus }, existingDraftReference: string | null): string | null {
  if (plan.status !== 'ACTIVE' && plan.status !== 'UNDER_REVIEW') return 'A new version can only be started from a plan that is in use.';
  if (existingDraftReference) return `There is already a draft of the next version (${existingDraftReference}).`;
  return null;
}

/** The fields a new version starts with, copied from the plan it replaces. */
export function nextVersionFrom<T extends { id: string; versionNumber: number }>(plan: T): { versionNumber: number; supersedesId: string } {
  return { versionNumber: plan.versionNumber + 1, supersedesId: plan.id };
}

/** The review date to use: the one given, or the domain's default counted from `from`. Throws a message when it is not usable. */
export function resolveReviewDate(requested: Date | null | undefined, domain: CarePlanDomain, from: Date): { date: Date } | { error: string } {
  const date = requested ?? new Date(from.getTime() + DEFAULT_REVIEW_DAYS[domain] * DAY);
  if (Number.isNaN(date.getTime())) return { error: 'That review date is not valid.' };
  if (date.getTime() <= from.getTime()) return { error: 'The review date must be in the future.' };
  if (date.getTime() - from.getTime() > MAXIMUM_REVIEW_DAYS * DAY) return { error: 'Care plans are reviewed monthly: choose a date within 31 days.' };
  return { date };
}

/** Statuses a review can be recorded against. */
export function canReviewPlan(status: CarePlanStatus): boolean {
  return status === 'ACTIVE' || status === 'UNDER_REVIEW';
}

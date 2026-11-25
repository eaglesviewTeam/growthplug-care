import { VERSION_SUFFIX } from '../constants/continuity.constants';
import type { ApprovalDecision, PlanRowFacts, PlanSiblingFacts } from '../interfaces/continuity-row.interface';

const VERSION_PATTERN = new RegExp(`${VERSION_SUFFIX}\\d+$`);

/** BCP-2026-0003-v2 and BCP-2026-0003 are two versions of the same plan. */
export function baseReference(reference: string): string {
  return reference.replace(VERSION_PATTERN, '');
}

export function versionReference(base: string, versionNumber: number): string {
  return versionNumber <= 1 ? base : `${base}${VERSION_SUFFIX}${versionNumber}`;
}

/** True when a reference belongs to the plan with this base reference. */
export function isVersionOf(reference: string, base: string): boolean {
  return baseReference(reference) === base;
}

/**
 * A plan goes live only when someone other than its owner and author approves it,
 * so nobody signs off their own emergency procedure.
 */
export function approvalDecision(plan: PlanRowFacts, approverId: string): ApprovalDecision {
  if (plan.status !== 'DRAFT') return { ok: false, reason: 'Only a draft plan can be approved.' };
  const authorId = typeof plan.createdBy === 'object' && plan.createdBy ? (plan.createdBy as { id?: string }).id : undefined;
  if (plan.ownerId === approverId || authorId === approverId) {
    return { ok: false, reason: 'Someone other than the plan’s owner or author must approve it.' };
  }
  return { ok: true, reason: null };
}

/** A new version can be started from a live plan, one at a time. */
export function newVersionDecision(plan: Pick<PlanRowFacts, 'status'>, siblings: PlanSiblingFacts[]): ApprovalDecision {
  if (plan.status !== 'ACTIVE') return { ok: false, reason: 'Only a live plan can have a new version started.' };
  if (siblings.some((sibling) => sibling.status === 'DRAFT')) return { ok: false, reason: 'A new version is already being drafted. Finish or archive it first.' };
  return { ok: true, reason: null };
}

/** When a version goes live, every other live version of the plan is retired. */
export function versionsToArchive(siblings: PlanSiblingFacts[], approvedId: string): string[] {
  return siblings.filter((sibling) => sibling.id !== approvedId && sibling.status === 'ACTIVE').map((sibling) => sibling.id);
}

export function nextVersionNumber(siblings: PlanSiblingFacts[]): number {
  return siblings.reduce((highest, sibling) => Math.max(highest, sibling.versionNumber), 0) + 1;
}

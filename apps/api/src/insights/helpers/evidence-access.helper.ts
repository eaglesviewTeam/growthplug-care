import { hasPermission, type InsightEvidence, type PermissionKey, type RequestUser } from '@growthplug-care/shared-types';
import { INSIGHT_PERMISSION_KEYS } from '../constants/insight.constants';

/**
 * Whether the user may see an insight. They need the permission the insight was worked out from, in that insight's
 * home; an organisation-level insight (no home) needs it organisation-wide.
 */
export function canSeeInsight(user: Pick<RequestUser, 'access'>, row: { careHomeId: string | null }, requiredPermission: PermissionKey): boolean {
  if (row.careHomeId) return hasPermission(user.access, requiredPermission, row.careHomeId);
  return user.access.organisation.includes(requiredPermission);
}

/** Reads the permission an insight needs from its stored evidence. Anything unrecognised fails closed. */
export function requiredPermissionOf(evidence: unknown): PermissionKey | null {
  const value = (evidence as Partial<InsightEvidence> | null)?.requiredPermission;
  return value && INSIGHT_PERMISSION_KEYS.includes(value) ? value : null;
}

/**
 * Where-clause fragment limiting a list of insights to those the user may see. One branch per permission key: the
 * stored key must match and the home must be one the user holds that permission in (or any home, when held
 * organisation-wide, which also admits organisation-level insights).
 */
export function visibleInsightsWhere(user: Pick<RequestUser, 'access'>, scopeFor: (key: PermissionKey) => { all: boolean; homeIds: string[] }): { OR: object[] } {
  const branches: object[] = [];
  for (const key of INSIGHT_PERMISSION_KEYS) {
    const scope = scopeFor(key);
    const match = { evidence: { path: ['requiredPermission'], equals: key } };
    if (scope.all) branches.push(match);
    else if (scope.homeIds.length) branches.push({ ...match, careHomeId: { in: scope.homeIds } });
  }
  // No branch means the user may see nothing; an impossible id keeps the query valid.
  return { OR: branches.length ? branches : [{ id: '00000000-0000-0000-0000-000000000000' }] };
}

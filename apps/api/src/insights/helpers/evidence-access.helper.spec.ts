import type { PermissionKey, ResolvedAccess } from '@growthplug-care/shared-types';
import { canSeeInsight, requiredPermissionOf, visibleInsightsWhere } from './evidence-access.helper';

const access = (organisation: PermissionKey[], homes: Record<string, PermissionKey[]> = {}): { access: ResolvedAccess } => ({ access: { organisation, homes, allHomeIds: ['h1', 'h2'] } });

describe('canSeeInsight', () => {
  it('needs the source permission in the insight’s home', () => {
    const manager = access([], { h1: ['incident:view'] });
    expect(canSeeInsight(manager, { careHomeId: 'h1' }, 'incident:view')).toBe(true);
    expect(canSeeInsight(manager, { careHomeId: 'h2' }, 'incident:view')).toBe(false);
    expect(canSeeInsight(manager, { careHomeId: 'h1' }, 'complaint:view')).toBe(false);
  });
  it('needs the permission organisation-wide for an insight with no home', () => {
    expect(canSeeInsight(access([], { h1: ['incident:view'] }), { careHomeId: null }, 'incident:view')).toBe(false);
    expect(canSeeInsight(access(['incident:view']), { careHomeId: null }, 'incident:view')).toBe(true);
  });
});

describe('requiredPermissionOf', () => {
  it('reads a known key and fails closed on anything else', () => {
    expect(requiredPermissionOf({ requiredPermission: 'incident:view' })).toBe('incident:view');
    expect(requiredPermissionOf({ requiredPermission: 'resident:view' })).toBeNull();
    expect(requiredPermissionOf([])).toBeNull();
    expect(requiredPermissionOf(null)).toBeNull();
  });
});

describe('visibleInsightsWhere', () => {
  const scopes: Record<string, { all: boolean; homeIds: string[] }> = { 'incident:view': { all: false, homeIds: ['h1'] }, 'compliance:view': { all: true, homeIds: ['h1', 'h2'] } };
  const where = visibleInsightsWhere(access([]), (key) => scopes[key] ?? { all: false, homeIds: [] });
  it('has one branch per permission the user holds, narrowed to their homes unless held everywhere', () => {
    expect(where.OR).toHaveLength(2);
    expect(where.OR).toContainEqual({ evidence: { path: ['requiredPermission'], equals: 'incident:view' }, careHomeId: { in: ['h1'] } });
    expect(where.OR).toContainEqual({ evidence: { path: ['requiredPermission'], equals: 'compliance:view' } });
  });
  it('matches nothing when the user holds no source permission', () => {
    const nothing = visibleInsightsWhere(access([]), () => ({ all: false, homeIds: [] }));
    expect(nothing.OR).toEqual([{ id: '00000000-0000-0000-0000-000000000000' }]);
  });
});

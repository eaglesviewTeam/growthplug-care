import { hasPermission, homeScopeFor } from './permissions.helpers';
import { SYSTEM_ROLES } from './system-roles.constants';
import type { ResolvedAccess } from './permissions.types';

const access: ResolvedAccess = {
  organisation: ['dashboard:view'],
  homes: { 'home-a': ['compliance:view', 'compliance:approve'], 'home-b': ['compliance:view'] },
  allHomeIds: [],
};

describe('permission helpers', () => {
  it('grants per home and organisation-wide', () => {
    expect(hasPermission(access, 'compliance:approve', 'home-a')).toBe(true);
    expect(hasPermission(access, 'compliance:approve', 'home-b')).toBe(false);
    expect(hasPermission(access, 'compliance:approve', 'home-c')).toBe(false);
    expect(hasPermission(access, 'dashboard:view', 'home-c')).toBe(true);
  });

  it('answers "anywhere" when no home is given', () => {
    expect(hasPermission(access, 'compliance:approve')).toBe(true);
    expect(hasPermission(access, 'user:create')).toBe(false);
    expect(hasPermission(undefined, 'dashboard:view')).toBe(false);
  });

  it('lists the homes a permission covers', () => {
    expect(homeScopeFor(access, 'compliance:view')).toEqual({ all: false, homeIds: ['home-a', 'home-b'] });
    expect(homeScopeFor(access, 'compliance:approve').homeIds).toEqual(['home-a']);
    expect(homeScopeFor({ ...access, allHomeIds: ['x', 'y'] }, 'dashboard:view')).toEqual({ all: true, homeIds: ['x', 'y'] });
  });
});

describe('system roles', () => {
  it('never lets staff approve or manage users', () => {
    const staff = SYSTEM_ROLES.find((role) => role.key === 'staff_member');
    expect(staff.permissions).not.toContain('compliance:approve');
    expect(staff.permissions).not.toContain('user:create');
  });

  it('gives the organisation administrator every permission', () => {
    const admin = SYSTEM_ROLES.find((role) => role.key === 'organisation_administrator');
    const unique = new Set(SYSTEM_ROLES.flatMap((role) => role.permissions));
    expect(admin.permissions.length).toBe(unique.size);
  });

  it('keeps read-only reviewers to view permissions', () => {
    const reviewer = SYSTEM_ROLES.find((role) => role.key === 'read_only_reviewer');
    expect(reviewer.permissions.every((key) => key.endsWith(':view'))).toBe(true);
  });
});

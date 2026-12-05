import type { PermissionKey } from '@growthplug-care/shared-types';

export const CARE_TABS: { label: string; href: string; permission: PermissionKey }[] = [
  { label: 'Oversight', href: '/care/', permission: 'clinical:view' },
  { label: 'Care plans', href: '/care/plans/', permission: 'clinical:view' },
  { label: 'Forms', href: '/care/forms/', permission: 'clinical:view' },
];

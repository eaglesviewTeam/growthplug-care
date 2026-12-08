import type { PermissionKey } from '@growthplug-care/shared-types';

/** The care and clinical pages, in the order they appear in the sidebar. */
export const CARE_PAGES: { label: string; href: string; permission: PermissionKey }[] = [
  { label: 'Care overview', href: '/care/', permission: 'clinical:approve' },
  { label: 'My residents', href: '/care/my-day/', permission: 'clinical:create' },
  { label: 'Handover', href: '/care/handover/', permission: 'clinical:view' },
  { label: 'Approvals', href: '/care/approvals/', permission: 'clinical:approve' },
  { label: 'Care plans', href: '/care/plans/', permission: 'clinical:view' },
  { label: 'Daily record', href: '/care/daily-log/', permission: 'clinical:view' },
  { label: 'Assignments', href: '/care/assignments/', permission: 'clinical:assign' },
  { label: 'Forms', href: '/care/forms/', permission: 'clinical:view' },
];

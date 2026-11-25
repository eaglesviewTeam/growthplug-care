import type { PermissionKey } from '@growthplug-care/shared-types';

export interface AdministrationTab {
  label: string;
  href: string;
  anyOf: PermissionKey[];
}

export const ADMINISTRATION_TABS: AdministrationTab[] = [
  { label: 'Organisation', href: '/administration/organisation', anyOf: ['organisation:view'] },
  { label: 'Care homes', href: '/administration/care-homes', anyOf: ['careHome:view'] },
  { label: 'Regions', href: '/administration/regions', anyOf: ['region:view'] },
  { label: 'Departments', href: '/administration/departments', anyOf: ['department:view'] },
  { label: 'People', href: '/administration/users', anyOf: ['user:view'] },
  { label: 'Roles & permissions', href: '/administration/roles', anyOf: ['role:view'] },
  { label: 'Compliance categories', href: '/administration/categories', anyOf: ['compliance:configure'] },
  { label: 'Escalation rules', href: '/administration/escalation', anyOf: ['organisation:configure'] },
  { label: 'Activity log', href: '/administration/audit-log', anyOf: ['auditLog:view'] },
  { label: 'Data import', href: '/administration/imports', anyOf: ['dataImport:view'] },
];

export const HOME_TYPE_OPTIONS = ['Residential', 'Nursing', 'Dementia care', 'Supported living'].map((value) => ({ value, label: value }));
export const SERVICE_TYPE_OPTIONS = ['Older people', 'Learning disability', 'Mental health', 'Physical disability'].map((value) => ({ value, label: value }));
export const REGISTRATION_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'REGISTERED', label: 'Registered' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'DEREGISTERED', label: 'De-registered' },
];
export const SCOPE_OPTIONS = [
  { value: 'CARE_HOME', label: 'One care home' },
  { value: 'REGION', label: 'A whole region' },
  { value: 'ORGANISATION', label: 'The whole organisation' },
];

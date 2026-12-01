import type { ComponentType } from 'react';
import { Building2, Download, History, Home, KeyRound, MapPin, Network, Tag, Users, Workflow } from 'lucide-react';
import type { PermissionKey } from '@growthplug-care/shared-types';

export interface AdministrationTab {
  label: string;
  href: string;
  anyOf: PermissionKey[];
  icon: ComponentType<{ size?: number }>;
  /** The sidebar line this page sits under; its pages are the tabs across the top. */
  group: string;
}

export const ADMINISTRATION_TABS: AdministrationTab[] = [
  { label: 'Organisation', group: 'Organisation', href: '/administration/organisation', anyOf: ['organisation:view'], icon: Building2 },
  { label: 'Care homes', group: 'Organisation', href: '/administration/care-homes', anyOf: ['careHome:view'], icon: Home },
  { label: 'Regions', group: 'Organisation', href: '/administration/regions', anyOf: ['region:view'], icon: MapPin },
  { label: 'Departments', group: 'Organisation', href: '/administration/departments', anyOf: ['department:view'], icon: Network },
  { label: 'People', group: 'People & access', href: '/administration/users', anyOf: ['user:view'], icon: Users },
  { label: 'Roles & permissions', group: 'People & access', href: '/administration/roles', anyOf: ['role:view'], icon: KeyRound },
  { label: 'Compliance categories', group: 'Rules & records', href: '/administration/categories', anyOf: ['compliance:configure'], icon: Tag },
  { label: 'Escalation rules', group: 'Rules & records', href: '/administration/escalation', anyOf: ['organisation:configure'], icon: Workflow },
  { label: 'Activity log', group: 'Rules & records', href: '/administration/audit-log', anyOf: ['auditLog:view'], icon: History },
  { label: 'Data import', group: 'Rules & records', href: '/administration/imports', anyOf: ['dataImport:view'], icon: Download },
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

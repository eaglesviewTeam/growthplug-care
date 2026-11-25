import { RESOURCE_ACTIONS } from './permissions.constants';
import { permissionKey } from './permissions.helpers';
import type { PermissionAction, PermissionKey, PermissionResource, SystemRoleDefinition } from './permissions.types';

const resources = Object.keys(RESOURCE_ACTIONS) as PermissionResource[];

function grant(resource: PermissionResource, actions: readonly PermissionAction[] | 'all'): PermissionKey[] {
  const allowed = RESOURCE_ACTIONS[resource] as readonly PermissionAction[];
  const chosen = actions === 'all' ? allowed : actions.filter((action) => allowed.includes(action));
  return chosen.map((action) => permissionKey(resource, action));
}

const ALL_PERMISSIONS = resources.flatMap((resource) => grant(resource, 'all'));
const VIEW: PermissionAction[] = ['view'];
const VIEW_EXPORT: PermissionAction[] = ['view', 'export'];

const complianceDelivery = grant('compliance', ['view', 'create', 'edit', 'submit', 'assign', 'approve', 'reject', 'export']);
const evidenceDelivery = grant('evidence', ['view', 'create', 'edit', 'verify', 'export']);
const taskDelivery = grant('task', 'all');

/** Role the organisation administrator keeps whatever else is edited, so it cannot be locked out. */
export const ORGANISATION_ADMINISTRATOR_KEY = 'organisation_administrator';

/** Seeded for every new organisation, then editable by that organisation. */
export const SYSTEM_ROLES: SystemRoleDefinition[] = [
  {
    key: ORGANISATION_ADMINISTRATOR_KEY,
    name: 'Organisation Administrator',
    description: 'Manages organisation settings, homes, users and permissions.',
    permissions: ALL_PERMISSIONS,
  },
  {
    key: 'group_management',
    name: 'Director / Group Management',
    description: 'Views organisation-wide performance, compliance and reports.',
    permissions: [
      ...grant('incident', VIEW_EXPORT),
      ...grant('risk', VIEW_EXPORT),
      ...grant('complaint', VIEW_EXPORT),
      ...grant('audit', VIEW_EXPORT),
      ...grant('correctiveAction', VIEW_EXPORT),
      ...grant('dashboard', VIEW),
      ...grant('report', VIEW_EXPORT),
      ...grant('compliance', VIEW_EXPORT),
      ...grant('evidence', VIEW),
      ...grant('task', VIEW),
      ...grant('careHome', VIEW),
      ...grant('region', VIEW),
      ...grant('department', VIEW),
      ...grant('user', VIEW),
      ...grant('auditLog', VIEW),
    ],
  },
  {
    key: 'regional_manager',
    name: 'Regional Manager',
    description: 'Monitors and manages the homes in an assigned region.',
    permissions: [
      ...grant('incident', ['view', 'create', 'edit', 'assign', 'close', 'export']),
      ...grant('risk', ['view', 'create', 'edit', 'assign', 'close', 'export']),
      ...grant('complaint', ['view', 'create', 'edit', 'assign', 'close', 'export']),
      ...grant('safeguarding', ['create']),
      ...grant('audit', ['view', 'create', 'edit', 'submit', 'assign', 'approve', 'reject', 'export']),
      ...grant('correctiveAction', ['view', 'create', 'edit', 'assign', 'submit', 'verify', 'close', 'export']),
      ...complianceDelivery,
      ...evidenceDelivery,
      ...taskDelivery,
      ...grant('dashboard', VIEW),
      ...grant('report', VIEW_EXPORT),
      ...grant('careHome', ['view', 'edit']),
      ...grant('region', VIEW),
      ...grant('department', VIEW),
      ...grant('user', ['view', 'create', 'edit', 'assign']),
      ...grant('role', VIEW),
      ...grant('auditLog', VIEW),
    ],
  },
  {
    key: 'compliance_manager',
    name: 'Compliance Manager',
    description: 'Manages compliance registers, reviews and governance.',
    permissions: [
      ...grant('incident', 'all'),
      ...grant('risk', 'all'),
      ...grant('complaint', 'all'),
      ...grant('safeguarding', ['create']),
      ...grant('audit', 'all'),
      ...grant('correctiveAction', 'all'),
      ...grant('compliance', 'all'),
      ...grant('evidence', 'all'),
      ...taskDelivery,
      ...grant('dashboard', VIEW),
      ...grant('report', VIEW_EXPORT),
      ...grant('careHome', VIEW),
      ...grant('region', VIEW),
      ...grant('department', VIEW),
      ...grant('user', VIEW),
      ...grant('auditLog', VIEW),
    ],
  },
  {
    key: 'quality_assurance_manager',
    name: 'Quality Assurance Manager',
    description: 'Reviews standards, results and improvement actions.',
    permissions: [
      ...grant('incident', ['view', 'close', 'export']),
      ...grant('risk', ['view', 'edit', 'export']),
      ...grant('complaint', ['view', 'close', 'export']),
      ...grant('safeguarding', ['create']),
      ...grant('audit', ['view', 'approve', 'reject', 'export', 'configure']),
      ...grant('correctiveAction', ['view', 'create', 'verify', 'close', 'export']),
      ...grant('compliance', ['view', 'approve', 'reject', 'export']),
      ...grant('evidence', ['view', 'verify', 'export']),
      ...grant('task', ['view', 'create', 'edit', 'assign']),
      ...grant('dashboard', VIEW),
      ...grant('report', VIEW_EXPORT),
      ...grant('careHome', VIEW),
      ...grant('department', VIEW),
    ],
  },
  {
    key: 'care_home_manager',
    name: 'Care Home Manager',
    description: 'Manages all authorised activity in an assigned home.',
    permissions: [
      ...grant('incident', ['view', 'create', 'edit', 'assign', 'close']),
      ...grant('risk', ['view', 'create', 'edit', 'assign']),
      ...grant('complaint', ['view', 'create', 'edit', 'assign', 'close']),
      ...grant('safeguarding', ['create']),
      ...grant('audit', ['view', 'create', 'edit', 'submit', 'assign', 'approve', 'reject']),
      ...grant('correctiveAction', ['view', 'create', 'edit', 'assign', 'submit', 'verify', 'close']),
      ...complianceDelivery,
      ...evidenceDelivery,
      ...taskDelivery,
      ...grant('dashboard', VIEW),
      ...grant('report', VIEW),
      ...grant('careHome', ['view', 'edit']),
      ...grant('department', ['view', 'create', 'edit']),
      ...grant('user', ['view', 'create', 'edit', 'assign']),
      ...grant('role', VIEW),
    ],
  },
  {
    key: 'deputy_home_manager',
    name: 'Deputy Home Manager',
    description: 'Supports home management and oversees assigned activities.',
    permissions: [
      ...grant('incident', ['view', 'create', 'edit']),
      ...grant('risk', ['view', 'create']),
      ...grant('complaint', ['view', 'create', 'edit']),
      ...grant('safeguarding', ['create']),
      ...grant('audit', ['view', 'create', 'edit', 'submit']),
      ...grant('correctiveAction', ['view', 'create', 'edit', 'assign', 'submit']),
      ...grant('compliance', ['view', 'create', 'edit', 'submit', 'assign']),
      ...grant('evidence', ['view', 'create', 'edit']),
      ...grant('task', 'all'),
      ...grant('dashboard', VIEW),
      ...grant('careHome', VIEW),
      ...grant('department', VIEW),
      ...grant('user', VIEW),
    ],
  },
  {
    key: 'compliance_officer',
    name: 'Compliance Officer',
    description: 'Completes compliance activities and monitors outstanding requirements.',
    permissions: [
      ...grant('incident', ['view', 'create', 'edit']),
      ...grant('risk', ['view', 'create', 'edit']),
      ...grant('complaint', VIEW),
      ...grant('safeguarding', ['create']),
      ...grant('audit', ['view', 'edit', 'submit']),
      ...grant('correctiveAction', ['view', 'create', 'edit', 'submit']),
      ...grant('compliance', ['view', 'edit', 'submit']),
      ...grant('evidence', ['view', 'create', 'edit']),
      ...grant('task', ['view', 'create', 'edit', 'close']),
      ...grant('dashboard', VIEW),
      ...grant('careHome', VIEW),
    ],
  },
  {
    key: 'department_manager',
    name: 'Department Manager',
    description: 'Manages department-specific responsibilities.',
    permissions: [
      ...grant('incident', ['view', 'create']),
      ...grant('complaint', ['create']),
      ...grant('safeguarding', ['create']),
      ...grant('compliance', ['view', 'submit']),
      ...grant('correctiveAction', ['submit']),
      ...grant('evidence', ['view', 'create']),
      ...grant('task', ['view', 'create', 'edit', 'assign', 'close']),
      ...grant('dashboard', VIEW),
      ...grant('careHome', VIEW),
      ...grant('user', VIEW),
    ],
  },
  {
    key: 'staff_member',
    name: 'Staff Member',
    description: 'Completes assigned tasks and submits reports.',
    permissions: [
      ...grant('incident', ['create']),
      ...grant('complaint', ['create']),
      ...grant('safeguarding', ['create']),
      ...grant('task', ['view', 'edit', 'close']),
      ...grant('correctiveAction', ['submit']),
      ...grant('compliance', ['submit']),
      ...grant('evidence', ['create']),
      ...grant('dashboard', VIEW),
      ...grant('careHome', VIEW),
    ],
  },
  {
    key: 'auditor',
    name: 'Auditor / Inspector',
    description: 'Conducts assigned audits and inspections.',
    permissions: [
      ...grant('incident', ['create']),
      ...grant('safeguarding', ['create']),
      ...grant('audit', ['view', 'submit']),
      ...grant('correctiveAction', ['submit']),
      ...grant('compliance', VIEW),
      ...grant('evidence', ['view', 'create']),
      ...grant('task', ['view', 'edit']),
      ...grant('dashboard', VIEW),
      ...grant('careHome', VIEW),
    ],
  },
  {
    key: 'read_only_reviewer',
    name: 'Read-only Reviewer',
    description: 'Views permitted information and reports without changing records.',
    permissions: [
      ...grant('incident', VIEW),
      ...grant('risk', VIEW),
      ...grant('complaint', VIEW),
      ...grant('audit', VIEW),
      ...grant('correctiveAction', VIEW),
      ...grant('compliance', VIEW),
      ...grant('evidence', VIEW),
      ...grant('task', VIEW),
      ...grant('dashboard', VIEW),
      ...grant('report', VIEW),
      ...grant('careHome', VIEW),
      ...grant('region', VIEW),
      ...grant('department', VIEW),
    ],
  },
  {
    key: 'safeguarding_lead',
    name: 'Safeguarding Lead',
    description: 'Handles safeguarding concerns. The only built-in role that can read safeguarding cases.',
    permissions: [
      ...grant('safeguarding', 'all'),
      ...grant('incident', ['view', 'create', 'edit', 'assign', 'close', 'export']),
      ...grant('complaint', ['view', 'create']),
      ...grant('correctiveAction', ['view', 'create', 'edit', 'assign', 'verify', 'close']),
      ...grant('evidence', ['view', 'create', 'edit', 'verify']),
      ...grant('task', ['view', 'create', 'edit', 'assign', 'close']),
      ...grant('dashboard', VIEW),
      ...grant('careHome', VIEW),
      ...grant('user', VIEW),
    ],
  },
];

export const ALL_PERMISSION_KEYS = ALL_PERMISSIONS;

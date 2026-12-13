import type { OrganisationView } from './organisation.types';

export interface PlatformCountByLabel {
  label: string;
  count: number;
}

export interface PlatformSummary {
  organisations: number;
  homes: number;
  users: number;
  residents: number;
  organisationsByStatus: PlatformCountByLabel[];
  organisationsByPackage: PlatformCountByLabel[];
  recentOrganisations: OrganisationView[];
}

export interface PlatformOrganisationHome {
  id: string;
  name: string;
  operatingStatus: string;
  residents: number;
  staff: number;
}

export interface PlatformOrganisationAdministrator {
  id: string;
  displayName: string;
  email: string;
  accountStatus: string;
  lastLoginAt: string | null;
}

export interface PlatformOrganisationDetail {
  organisation: OrganisationView;
  homes: PlatformOrganisationHome[];
  administrators: PlatformOrganisationAdministrator[];
  usage: { homes: number; users: number; activeUsers: number; residents: number };
}

export interface PlatformAdminView {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PlatformAdminCreated {
  admin: PlatformAdminView;
  /** Shown once so it can be passed on; it is never stored in readable form. */
  temporaryPassword: string;
}

export interface PlatformPackageView {
  key: string;
  modules: string[];
  organisations: number;
}

export interface PlatformAuditEntry {
  id: string;
  organisationId: string | null;
  organisationName: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
}

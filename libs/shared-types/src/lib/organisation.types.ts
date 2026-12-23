import type {
  HomeOperatingStatus,
  HomeRegistrationStatus,
  OrganisationStatus,
  RecordStatus,
  SubscriptionPackage,
} from './enums.types';

import type { CareHomeLinkView } from './care-home-extras.types';
export interface OrganisationView {
  id: string;
  legalName: string;
  tradingName: string | null;
  registrationNumber: string | null;
  providerRegistration: string | null;
  registeredAddress: string | null;
  contactEmail: string;
  contactPhone: string | null;
  website: string | null;
  logoUrl: string | null;
  timezone: string;
  defaultLanguage: string;
  subscriptionPackage: SubscriptionPackage;
  subscriptionStatus: string;
  enabledModules: string[];
  status: OrganisationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PersonSummary {
  id: string;
  displayName: string;
  email?: string;
}

export interface RegionView {
  id: string;
  organisationId: string;
  name: string;
  code: string;
  description: string | null;
  managerId: string | null;
  manager: PersonSummary | null;
  status: RecordStatus;
  careHomeCount?: number;
  createdAt: string;
}

export interface CareHomeView {
  id: string;
  organisationId: string;
  regionId: string | null;
  region: { id: string; name: string } | null;
  name: string;
  code: string;
  locationRegistration: string | null;
  registeredProvider: string | null;
  homeManagerId: string | null;
  homeManager: PersonSummary | null;
  deputyManagerId: string | null;
  deputyManager: PersonSummary | null;
  address: string | null;
  postcode: string | null;
  phone: string | null;
  email: string | null;
  homeType: string | null;
  serviceType: string | null;
  registeredBeds: number;
  operationalBeds: number;
  currentOccupancy: number;
  registrationDate: string | null;
  registrationStatus: HomeRegistrationStatus;
  openingDate: string | null;
  operatingStatus: HomeOperatingStatus;
  timezone: string | null;
  /** The person the CQC sends to work with the home on an inspection. */
  inspectionBuddyName: string | null;
  inspectionBuddyPhone: string | null;
  inspectionBuddyEmail: string | null;
  links: CareHomeLinkView[];
  createdAt: string;
}

export interface DepartmentView {
  id: string;
  organisationId: string;
  careHomeId: string | null;
  careHome: { id: string; name: string } | null;
  name: string;
  code: string;
  description: string | null;
  managerId: string | null;
  manager: PersonSummary | null;
  isActive: boolean;
}

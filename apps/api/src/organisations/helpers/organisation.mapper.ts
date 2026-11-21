import type { OrganisationView } from '@growthplug-care/shared-types';

export function toOrganisationView(row: any): OrganisationView {
  return {
    id: row.id,
    legalName: row.legalName,
    tradingName: row.tradingName,
    registrationNumber: row.registrationNumber,
    providerRegistration: row.providerRegistration,
    registeredAddress: row.registeredAddress,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    website: row.website,
    logoUrl: row.logoUrl,
    timezone: row.timezone,
    defaultLanguage: row.defaultLanguage,
    subscriptionPackage: row.subscriptionPackage,
    subscriptionStatus: row.subscriptionStatus,
    enabledModules: row.enabledModules,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

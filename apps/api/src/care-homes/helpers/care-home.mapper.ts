import type { CareHomeView } from '@growthplug-care/shared-types';
import { PERSON_SELECT, toPersonSummary } from '../../common/helpers/person-summary.helper';

export const CARE_HOME_INCLUDE = {
  region: { select: { id: true, name: true } },
  homeManager: { select: PERSON_SELECT },
  deputyManager: { select: PERSON_SELECT },
  links: { where: { deletedAt: null }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] as Array<{ sortOrder?: 'asc'; createdAt?: 'asc' }>, select: { id: true, label: true, url: true } },
} as const;

const iso = (value: Date | null) => value?.toISOString() ?? null;

export function toCareHomeView(row: any): CareHomeView {
  return {
    id: row.id,
    organisationId: row.organisationId,
    regionId: row.regionId,
    region: row.region ?? null,
    name: row.name,
    code: row.code,
    locationRegistration: row.locationRegistration,
    registeredProvider: row.registeredProvider,
    homeManagerId: row.homeManagerId,
    homeManager: toPersonSummary(row.homeManager),
    deputyManagerId: row.deputyManagerId,
    deputyManager: toPersonSummary(row.deputyManager),
    address: row.address,
    postcode: row.postcode,
    phone: row.phone,
    email: row.email,
    homeType: row.homeType,
    serviceType: row.serviceType,
    registeredBeds: row.registeredBeds,
    operationalBeds: row.operationalBeds,
    currentOccupancy: row.currentOccupancy,
    registrationDate: iso(row.registrationDate),
    registrationStatus: row.registrationStatus,
    openingDate: iso(row.openingDate),
    operatingStatus: row.operatingStatus,
    timezone: row.timezone,
    inspectionBuddyName: row.inspectionBuddyName ?? null,
    inspectionBuddyPhone: row.inspectionBuddyPhone ?? null,
    inspectionBuddyEmail: row.inspectionBuddyEmail ?? null,
    links: (row.links ?? []).map((link: { id: string; label: string; url: string }) => ({ id: link.id, label: link.label, url: link.url })),
    createdAt: row.createdAt.toISOString(),
  };
}

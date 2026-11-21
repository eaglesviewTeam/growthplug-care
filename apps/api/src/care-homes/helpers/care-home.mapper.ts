import type { CareHomeView } from '@growthplug-care/shared-types';
import { PERSON_SELECT, toPersonSummary } from '../../common/helpers/person-summary.helper';

export const CARE_HOME_INCLUDE = {
  region: { select: { id: true, name: true } },
  homeManager: { select: PERSON_SELECT },
  deputyManager: { select: PERSON_SELECT },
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
    createdAt: row.createdAt.toISOString(),
  };
}

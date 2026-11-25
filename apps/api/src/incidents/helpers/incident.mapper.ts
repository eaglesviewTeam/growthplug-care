import { INCIDENT_TRIAGE_DUE_HOURS, type IncidentExternalNotification, type IncidentPerson, type IncidentSummary, type IncidentWitness } from '@growthplug-care/shared-types';

export const INCIDENT_INCLUDE = {
  careHome: { select: { name: true } },
  category: { select: { name: true } },
  reporter: { select: { displayName: true } },
  investigator: { select: { displayName: true } },
} as const;

/** An incident nobody has triaged within the allowed time. */
export function isTriageLate(row: { status: string; reportedAt: Date }, now: Date): boolean {
  return row.status === 'REPORTED' && now.getTime() - row.reportedAt.getTime() > INCIDENT_TRIAGE_DUE_HOURS * 3_600_000;
}

export function toIncidentSummary(row: any, now: Date): IncidentSummary {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    kind: row.kind,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    incidentAt: row.incidentAt.toISOString(),
    reportedAt: row.reportedAt.toISOString(),
    severity: row.severity,
    status: row.status,
    reporterName: row.reporter.displayName,
    investigatorId: row.investigatorId,
    investigatorName: row.investigator?.displayName ?? null,
    escalatedAt: row.escalatedAt?.toISOString() ?? null,
    isTriageLate: isTriageLate(row, now),
  };
}

/** The JSON columns come back untyped, so read them defensively. */
export function readList<Item>(value: unknown): Item[] {
  return Array.isArray(value) ? (value as Item[]) : [];
}

export const readPeople = (value: unknown) => readList<IncidentPerson>(value);
export const readWitnesses = (value: unknown) => readList<IncidentWitness>(value);
export const readExternalNotifications = (value: unknown) => readList<IncidentExternalNotification>(value);

/** Trims free text and drops entries that have no name, so blank rows in a form do not become records. */
export function cleanPeople(entries: Array<{ name: string; role?: string; type: string }> | undefined): IncidentPerson[] | undefined {
  return entries?.filter((entry) => entry.name.trim()).map((entry) => ({ name: entry.name.trim(), role: entry.role?.trim() ?? '', type: entry.type as IncidentPerson['type'] }));
}

export function cleanWitnesses(entries: Array<{ name: string; contact?: string; statement?: string }> | undefined): IncidentWitness[] | undefined {
  return entries?.filter((entry) => entry.name.trim()).map((entry) => ({ name: entry.name.trim(), contact: entry.contact?.trim() ?? '', statement: entry.statement?.trim() ?? '' }));
}

export function cleanExternalNotifications(entries: Array<{ agency: string; notifiedAt: string; reference?: string; body?: string }> | undefined): IncidentExternalNotification[] | undefined {
  return entries?.filter((entry) => entry.agency.trim()).map((entry) => ({ agency: entry.agency.trim(), notifiedAt: new Date(entry.notifiedAt).toISOString(), reference: entry.reference?.trim() ?? '', body: entry.body?.trim() ?? '' }));
}

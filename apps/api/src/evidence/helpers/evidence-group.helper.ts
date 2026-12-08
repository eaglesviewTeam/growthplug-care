import { EVIDENCE_GROUP_TYPES, type EvidenceGroup } from '@growthplug-care/shared-types';

const NAMED_GROUPS = Object.keys(EVIDENCE_GROUP_TYPES) as Array<Exclude<EvidenceGroup, 'OTHER'>>;

/** Evidence belongs to a group when it is attached to, brought in from, or linked to a record of that group's types. */
function matchesTypes(types: string[]) {
  return [{ linkedEntityType: { in: types } }, { recordType: { in: types } }, { links: { some: { entityType: { in: types } } } }];
}

/** The Prisma filter for one Evidence Management group. "Other" is everything no named group claims. */
export function evidenceGroupFilter(group: EvidenceGroup): object {
  if (group !== 'OTHER') return { OR: matchesTypes(EVIDENCE_GROUP_TYPES[group]) };
  return { NOT: { OR: NAMED_GROUPS.flatMap((name) => matchesTypes(EVIDENCE_GROUP_TYPES[name])) } };
}

/** The first group a row belongs to, checking what it is attached to before what it is linked to. */
export function evidenceGroupOf(row: { linkedEntityType: string | null; recordType: string | null; links: Array<{ entityType: string }> }): EvidenceGroup {
  const direct = [row.linkedEntityType, row.recordType].filter((entry): entry is string => !!entry);
  for (const types of [direct, row.links.map((link) => link.entityType)]) {
    const found = NAMED_GROUPS.find((name) => types.some((type) => EVIDENCE_GROUP_TYPES[name].includes(type)));
    if (found) return found;
  }
  return 'OTHER';
}

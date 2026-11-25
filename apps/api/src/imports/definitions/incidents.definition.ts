import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, dayKey, lookupKey, parseImportDate, readDate, readEnum, readText } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY, IMPORT_REFERENCE_PREFIXES } from '../constants/import.constants';

const KINDS = ['INCIDENT', 'NEAR_MISS', 'ACCIDENT', 'HAZARD'] as const;
const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
const STATUSES = ['REPORTED', 'TRIAGE', 'INVESTIGATION', 'REVIEW', 'ACTION_MANAGEMENT', 'CLOSED'] as const;
const normalise = (text: string) => text.trim().toUpperCase().replace(/[\s-]+/g, '_');

export const incidentKey = (title: string, homeCode: string, incidentAt: Date | null): string => `${lookupKey(homeCode)}|${lookupKey(title)}|${dayKey(incidentAt)}`;

export const INCIDENTS_DEFINITION: ImportDefinition = {
  entity: 'INCIDENTS',
  label: 'Incidents',
  description: 'Historical incident records. Status is kept as given; no escalations, tasks or notifications are created. Safeguarding cases cannot be imported.',
  columns: [
    column('title', 'Title', true, 'A short summary.', 'Resident found on the floor beside bed'),
    column('careHomeCode', 'Care home code', true, '', 'OAK'),
    column('category', 'Category', true, 'Created if it does not exist.', 'Falls'),
    column('kind', 'Type', false, KINDS.join(', ') + '. Defaults to INCIDENT.', 'ACCIDENT'),
    column('incidentAt', 'Date and time of incident', true, 'YYYY-MM-DD HH:MM or DD/MM/YYYY HH:MM.', '2026-02-03 07:45'),
    column('reportedAt', 'Date and time reported', false, 'Defaults to the incident time.', '2026-02-03 08:10'),
    column('location', 'Location in the home', false, '', 'Room 14'),
    column('description', 'Description', true, '', 'Found sitting on the floor. No visible injury.'),
    column('severity', 'Severity', false, SEVERITIES.join(', ') + '. Defaults to MEDIUM.', 'HIGH'),
    column('status', 'Status', false, STATUSES.join(', ') + '. Defaults to CLOSED for historical records.', 'CLOSED'),
    column('reporterEmail', 'Reporter email', false, 'An existing user. Defaults to the person importing.', 'priya.nair@example.org'),
    column('investigatorEmail', 'Investigator email', false, 'An existing user.', 'david.okafor@example.org'),
    column('findings', 'Investigation findings', false, '', 'Call bell was out of reach.'),
    column('rootCause', 'Root cause', false, '', 'Equipment placement.'),
    column('lessonsLearned', 'Lessons learned', false, '', 'Check call bell position at every round.'),
    column('closedAt', 'Closed on', false, 'Needed when the status is CLOSED; defaults to the import day.', '2026-02-20'),
    column('closureComments', 'Closure comments', false, '', 'Actions complete.'),
  ],
  duplicateKey(values) {
    const at = values['incidentAt'] ? parseImportDate(values['incidentAt']) : null;
    return values['title'] && values['careHomeCode'] && at ? incidentKey(values['title'], values['careHomeCode'], at) : null;
  },
  validate(values, lookups) {
    const fields = new FieldCollector();
    fields.take(readText(values['title'], 'Title', { required: true, max: 200 }));
    fields.take(readText(values['category'], 'Category', { required: true, max: 120 }));
    fields.take(readText(values['description'], 'Description', { required: true, max: 8000 }));
    if (!values['careHomeCode']) fields.add('Care home code is required.');
    else if (!lookups.homeIdByCode.has(lookupKey(values['careHomeCode']))) fields.add(`Care home "${values['careHomeCode']}" does not exist. Import care homes first.`);
    fields.take(readEnum(values['kind'], KINDS, 'Type', 'INCIDENT'));
    fields.take(readEnum(values['severity'], SEVERITIES, 'Severity', 'MEDIUM'));
    const status = fields.take(readEnum(values['status'], STATUSES, 'Status', 'CLOSED'));
    const incidentAt = fields.take(readDate(values['incidentAt'], 'Date and time of incident', true));
    const reportedAt = fields.take(readDate(values['reportedAt'], 'Date and time reported', false));
    fields.take(readDate(values['closedAt'], 'Closed on', false));
    if (incidentAt && incidentAt.getTime() > Date.now()) fields.add('An historical incident cannot be in the future.');
    if (incidentAt && reportedAt && reportedAt < incidentAt) fields.add('The incident cannot be reported before it happened.');
    for (const key of ['reporterEmail', 'investigatorEmail']) if (values[key] && !lookups.userIdByEmail.has(lookupKey(values[key]))) fields.add(`"${values[key]}" is not a user yet.`);
    if (status && status !== 'REPORTED' && status !== 'TRIAGE' && !values['investigatorEmail']) fields.add(`An investigator is needed for status ${status}.`);
    return fields.errors;
  },
  async commit({ tx, lookups, nextReference }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      let categoryId = lookups.incidentCategoryIdByName.get(lookupKey(values['category']));
      if (!categoryId) {
        categoryId = (await tx.incidentCategory.create({ data: { organisationId: lookups.organisationId, name: values['category'], createdBy: IMPORT_CREATED_BY } })).id;
        lookups.incidentCategoryIdByName.set(lookupKey(values['category']), categoryId);
      }
      const status = normalise(values['status'] || 'CLOSED');
      const incidentAt = parseImportDate(values['incidentAt']) as Date;
      const incident = await tx.incident.create({
        data: {
          organisationId: lookups.organisationId,
          careHomeId: lookups.homeIdByCode.get(lookupKey(values['careHomeCode'])) as string,
          reference: await nextReference(IMPORT_REFERENCE_PREFIXES.incident),
          kind: normalise(values['kind'] || 'INCIDENT') as never,
          categoryId,
          title: values['title'],
          incidentAt,
          reportedAt: values['reportedAt'] ? (parseImportDate(values['reportedAt']) as Date) : incidentAt,
          location: values['location'] || null,
          description: values['description'],
          severity: normalise(values['severity'] || 'MEDIUM') as never,
          reporterId: values['reporterEmail'] ? (lookups.userIdByEmail.get(lookupKey(values['reporterEmail'])) as string) : lookups.importerId,
          investigatorId: values['investigatorEmail'] ? lookups.userIdByEmail.get(lookupKey(values['investigatorEmail'])) : null,
          status: status as never,
          investigationFindings: values['findings'] || null,
          rootCause: values['rootCause'] || null,
          lessonsLearned: values['lessonsLearned'] || null,
          closedAt: status === 'CLOSED' ? (values['closedAt'] ? parseImportDate(values['closedAt']) : new Date()) : null,
          closedById: status === 'CLOSED' ? lookups.importerId : null,
          closureComments: values['closureComments'] || null,
          createdBy: IMPORT_CREATED_BY,
        },
      });
      created.set(rowId, incident.id);
    }
    return created;
  },
};

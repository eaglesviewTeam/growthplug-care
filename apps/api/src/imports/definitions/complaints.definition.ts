import { COMPLAINT_CATEGORIES } from '@growthplug-care/shared-types';
import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, canonicalName, dayKey, lookupKey, parseImportDate, readDate, readEmail, readEnum, readInteger, readText } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY, IMPORT_REFERENCE_PREFIXES } from '../constants/import.constants';
import { ACKNOWLEDGEMENT_DAYS, DAY_MS, RESPONSE_DAYS } from '../../complaints/constants/complaint.constants';

const STATUSES = ['RECEIVED', 'ACKNOWLEDGED', 'ASSIGNED', 'INVESTIGATION', 'RESPONSE', 'RESOLVED', 'CLOSED'] as const;
const OUTCOMES = ['UPHELD', 'PARTIALLY_UPHELD', 'NOT_UPHELD', 'WITHDRAWN'] as const;
const normalise = (text: string) => text.trim().toUpperCase().replace(/[\s-]+/g, '_');
const AFTER_RECEIVED = ['ACKNOWLEDGED', 'ASSIGNED', 'INVESTIGATION', 'RESPONSE', 'RESOLVED', 'CLOSED'];
const NEEDS_HANDLER = ['ASSIGNED', 'INVESTIGATION', 'RESPONSE', 'RESOLVED', 'CLOSED'];
const FINISHED = ['RESOLVED', 'CLOSED'];

export const complaintKey = (complainant: string, homeCode: string, receivedAt: Date | null): string => `${lookupKey(homeCode)}|${lookupKey(complainant)}|${dayKey(receivedAt)}`;

export const COMPLAINTS_DEFINITION: ImportDefinition = {
  entity: 'COMPLAINTS',
  label: 'Complaints',
  description: 'Outstanding complaints and relevant history. No reminders or notifications are created.',
  columns: [
    column('careHomeCode', 'Care home code', true, '', 'OAK'),
    column('category', 'Category', true, `One of: ${COMPLAINT_CATEGORIES.join(', ')}.`, 'Communication'),
    column('receivedAt', 'Date received', true, 'YYYY-MM-DD or DD/MM/YYYY.', '2026-04-02'),
    column('complainantName', 'Complainant name', true, '', 'Margaret Ellis'),
    column('complainantEmail', 'Complainant email', false, '', 'margaret@example.org'),
    column('complainantPhone', 'Complainant phone', false, '', '07700 900001'),
    column('relationship', 'Relationship to resident', false, '', 'Daughter'),
    column('residentName', 'Resident name', false, '', 'Joan Ellis'),
    column('description', 'Description', true, '', 'We were not told about the room move.'),
    column('desiredOutcome', 'Desired outcome', false, '', 'An apology and a named contact.'),
    column('status', 'Status', false, STATUSES.join(', ') + '. Defaults to RECEIVED.', 'INVESTIGATION'),
    column('handlerEmail', 'Handler email', false, 'An existing user. Needed from ASSIGNED onwards.', 'david.okafor@example.org'),
    column('acknowledgedAt', 'Acknowledged on', false, 'Needed from ACKNOWLEDGED onwards.', '2026-04-03'),
    column('investigationDetails', 'Investigation details', false, '', 'Spoke to the night team.'),
    column('resolution', 'Resolution', false, 'Needed for RESOLVED and CLOSED.', 'Apology given and a keyworker named.'),
    column('outcome', 'Outcome', false, OUTCOMES.join(', ') + '. Needed for RESOLVED and CLOSED.', 'UPHELD'),
    column('closedAt', 'Closed on', false, 'Defaults to the import day when CLOSED.', '2026-04-20'),
    column('satisfactionRating', 'Satisfaction (1 to 5)', false, '', '4'),
  ],
  duplicateKey(values) {
    const at = values['receivedAt'] ? parseImportDate(values['receivedAt']) : null;
    return values['complainantName'] && values['careHomeCode'] && at ? complaintKey(values['complainantName'], values['careHomeCode'], at) : null;
  },
  validate(values, lookups) {
    const fields = new FieldCollector();
    if (!values['category']) fields.add('Category is required.');
    else if (!canonicalName(values['category'], COMPLAINT_CATEGORIES)) fields.add(`Category "${values['category']}" is not one of: ${COMPLAINT_CATEGORIES.join(', ')}.`);
    fields.take(readText(values['complainantName'], 'Complainant name', { required: true, max: 160 }));
    fields.take(readText(values['description'], 'Description', { required: true, max: 8000 }));
    fields.take(readEmail(values['complainantEmail'], 'Complainant email', false));
    if (!values['careHomeCode']) fields.add('Care home code is required.');
    else if (!lookups.homeIdByCode.has(lookupKey(values['careHomeCode']))) fields.add(`Care home "${values['careHomeCode']}" does not exist. Import care homes first.`);
    const status = fields.take(readEnum(values['status'], STATUSES, 'Status', 'RECEIVED'));
    fields.take(readDate(values['receivedAt'], 'Date received', true));
    const acknowledgedAt = fields.take(readDate(values['acknowledgedAt'], 'Acknowledged on', false));
    fields.take(readDate(values['closedAt'], 'Closed on', false));
    fields.take(readInteger(values['satisfactionRating'], 'Satisfaction', { min: 1, max: 5 }));
    if (values['outcome']) fields.take(readEnum(values['outcome'], OUTCOMES, 'Outcome'));
    if (values['handlerEmail'] && !lookups.userIdByEmail.has(lookupKey(values['handlerEmail']))) fields.add(`Handler "${values['handlerEmail']}" is not a user yet.`);
    if (status && AFTER_RECEIVED.includes(status) && !acknowledgedAt) fields.add(`An acknowledged date is needed for status ${status}.`);
    if (status && NEEDS_HANDLER.includes(status) && !values['handlerEmail']) fields.add(`A handler is needed for status ${status}.`);
    if (status && FINISHED.includes(status)) {
      if (!values['resolution']) fields.add('A resolution is needed for a resolved or closed complaint.');
      if (!values['outcome']) fields.add('An outcome is needed for a resolved or closed complaint.');
    }
    return fields.errors;
  },
  async commit({ tx, lookups, nextReference }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      const receivedAt = parseImportDate(values['receivedAt']) as Date;
      const status = normalise(values['status'] || 'RECEIVED');
      const complaint = await tx.complaint.create({
        data: {
          organisationId: lookups.organisationId,
          careHomeId: lookups.homeIdByCode.get(lookupKey(values['careHomeCode'])) as string,
          reference: await nextReference(IMPORT_REFERENCE_PREFIXES.complaint),
          category: canonicalName(values['category'], COMPLAINT_CATEGORIES) as string,
          receivedAt,
          complainantName: values['complainantName'],
          complainantEmail: values['complainantEmail'] ? values['complainantEmail'].toLowerCase() : null,
          complainantPhone: values['complainantPhone'] || null,
          relationshipToResident: values['relationship'] || null,
          residentName: values['residentName'] || null,
          description: values['description'],
          desiredOutcome: values['desiredOutcome'] || null,
          handlerId: values['handlerEmail'] ? lookups.userIdByEmail.get(lookupKey(values['handlerEmail'])) : null,
          status: status as never,
          acknowledgementDue: new Date(receivedAt.getTime() + ACKNOWLEDGEMENT_DAYS * DAY_MS),
          acknowledgedAt: values['acknowledgedAt'] ? parseImportDate(values['acknowledgedAt']) : null,
          responseDeadline: new Date(receivedAt.getTime() + RESPONSE_DAYS * DAY_MS),
          investigationDetails: values['investigationDetails'] || null,
          resolution: values['resolution'] || null,
          outcome: values['outcome'] ? (normalise(values['outcome']) as never) : null,
          closedAt: status === 'CLOSED' ? (values['closedAt'] ? parseImportDate(values['closedAt']) : new Date()) : null,
          satisfactionRating: values['satisfactionRating'] ? Number(values['satisfactionRating']) : null,
          createdBy: IMPORT_CREATED_BY,
        },
      });
      created.set(rowId, complaint.id);
    }
    return created;
  },
};

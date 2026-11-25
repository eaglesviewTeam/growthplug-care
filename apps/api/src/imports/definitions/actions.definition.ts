import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, lookupKey, parseImportDate, readDate, readEnum, readInteger, readText } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY, IMPORT_REFERENCE_PREFIXES } from '../constants/import.constants';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
const STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'VERIFIED', 'CLOSED', 'REJECTED', 'CANCELLED', 'REOPENED'] as const;
const NEEDS_OWNER = ['ASSIGNED', 'IN_PROGRESS', 'SUBMITTED'];
const FINISHED = ['VERIFIED', 'CLOSED'];
const normalise = (text: string) => text.trim().toUpperCase().replace(/[\s-]+/g, '_');

export const actionKey = (title: string, homeCode: string): string => `${lookupKey(homeCode)}|${lookupKey(title)}`;

export const ACTIONS_DEFINITION: ImportDefinition = {
  entity: 'ACTIONS',
  label: 'Corrective actions',
  description: 'Outstanding corrective actions. No tasks or notifications are created.',
  columns: [
    column('title', 'Action title', true, '', 'Replace the frayed hoist sling'),
    column('careHomeCode', 'Care home code', true, 'An existing care home.', 'OAK'),
    column('description', 'Description', false, '', 'Found during the March audit.'),
    column('priority', 'Priority', false, PRIORITIES.join(', ') + '. Defaults to MEDIUM.', 'HIGH'),
    column('status', 'Status', false, STATUSES.join(', ') + '. Defaults to OPEN.', 'IN_PROGRESS'),
    column('ownerEmail', 'Owner email', false, 'An existing user. Needed once work has been assigned.', 'ade.bello@example.org'),
    column('managerEmail', 'Manager email', false, 'An existing user.', 'david.okafor@example.org'),
    column('dueDate', 'Due date', true, 'YYYY-MM-DD or DD/MM/YYYY.', '2026-06-30'),
    column('raisedAt', 'Raised on', false, 'Defaults to the day of import.', '2026-03-12'),
    column('progress', 'Progress percent', false, '0 to 100.', '40'),
    column('actionPlan', 'Action plan', false, '', 'Order new slings and retire the old ones.'),
    column('sourceReference', 'Original reference', false, 'The reference in the old system.', 'OLD-0042'),
  ],
  duplicateKey: (values) => (values['title'] && values['careHomeCode'] ? actionKey(values['title'], values['careHomeCode']) : null),
  validate(values, lookups) {
    const fields = new FieldCollector();
    fields.take(readText(values['title'], 'Action title', { required: true, max: 160 }));
    if (!values['careHomeCode']) fields.add('Care home code is required.');
    else if (!lookups.homeIdByCode.has(lookupKey(values['careHomeCode']))) fields.add(`Care home "${values['careHomeCode']}" does not exist. Import care homes first.`);
    fields.take(readEnum(values['priority'], PRIORITIES, 'Priority', 'MEDIUM'));
    const status = fields.take(readEnum(values['status'], STATUSES, 'Status', 'OPEN'));
    fields.take(readDate(values['dueDate'], 'Due date', true));
    fields.take(readDate(values['raisedAt'], 'Raised on', false));
    fields.take(readInteger(values['progress'], 'Progress percent', { min: 0, max: 100 }));
    for (const key of ['ownerEmail', 'managerEmail']) if (values[key] && !lookups.userIdByEmail.has(lookupKey(values[key]))) fields.add(`"${values[key]}" is not a user yet.`);
    if (status && NEEDS_OWNER.includes(status) && !values['ownerEmail']) fields.add(`An owner is needed for status ${status}.`);
    return fields.errors;
  },
  async commit({ tx, lookups, nextReference }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      const status = normalise(values['status'] || 'OPEN');
      const action = await tx.correctiveAction.create({
        data: {
          organisationId: lookups.organisationId,
          careHomeId: lookups.homeIdByCode.get(lookupKey(values['careHomeCode'])) as string,
          reference: await nextReference(IMPORT_REFERENCE_PREFIXES.action),
          title: values['title'],
          description: values['description'] || null,
          sourceType: 'MANUAL',
          sourceReference: values['sourceReference'] || null,
          priority: normalise(values['priority'] || 'MEDIUM') as never,
          riskLevel: normalise(values['priority'] || 'MEDIUM') as never,
          ownerId: values['ownerEmail'] ? lookups.userIdByEmail.get(lookupKey(values['ownerEmail'])) : null,
          managerId: values['managerEmail'] ? lookups.userIdByEmail.get(lookupKey(values['managerEmail'])) : null,
          raisedAt: values['raisedAt'] ? parseImportDate(values['raisedAt']) ?? undefined : undefined,
          dueDate: parseImportDate(values['dueDate']) as Date,
          actionPlan: values['actionPlan'] || null,
          progress: Number(values['progress'] || (FINISHED.includes(status) ? 100 : 0)),
          status: status as never,
          closedAt: FINISHED.includes(status) ? new Date() : null,
          createdBy: IMPORT_CREATED_BY,
        },
      });
      created.set(rowId, action.id);
    }
    return created;
  },
};

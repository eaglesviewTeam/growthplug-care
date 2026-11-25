import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, lookupKey, readEmail, readEnum, readText } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY } from '../constants/import.constants';

const SCOPES = ['ORGANISATION', 'REGION', 'CARE_HOME'] as const;
const EMPLOYMENT_STATUSES = ['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'LEFT'] as const;
/** Handed out by hand in People so the importer can never create an administrator. */
const BLOCKED_ROLE_KEY = 'organisation_administrator';

export const userKey = (email: string): string => lookupKey(email);

const displayNameOf = (firstName: string, lastName: string) => `${firstName} ${lastName}`.trim();

export const USERS_DEFINITION: ImportDefinition = {
  entity: 'USERS',
  label: 'People',
  description: 'Staff accounts and their role. People are invited later; no passwords are imported and no emails are sent.',
  columns: [
    column('email', 'Email', true, 'Used to sign in. Must be unique.', 'ade.bello@example.org'),
    column('firstName', 'First name', true, '', 'Ade'),
    column('lastName', 'Last name', true, '', 'Bello'),
    column('jobTitle', 'Job title', false, '', 'Care Assistant'),
    column('employeeId', 'Employee ID', false, '', 'E1042'),
    column('phone', 'Phone', false, '', '07700 900000'),
    column('departmentName', 'Department', false, 'The name of an existing department.', 'Nursing'),
    column('managerEmail', 'Manager email', false, 'An existing user.', 'manager@example.org'),
    column('employmentStatus', 'Employment status', false, EMPLOYMENT_STATUSES.join(', ') + '. Defaults to ACTIVE.', 'ACTIVE'),
    column('roleKey', 'Role', true, 'The role key or name, for example staff_member or Care Home Manager.', 'staff_member'),
    column('scope', 'Access scope', true, SCOPES.join(', ') + '.', 'CARE_HOME'),
    column('scopeCode', 'Region or home code', false, 'Required when the scope is REGION or CARE_HOME.', 'OAK'),
  ],
  duplicateKey: (values) => (values['email'] ? userKey(values['email']) : null),
  validate(values, lookups) {
    const fields = new FieldCollector();
    fields.take(readEmail(values['email'], 'Email', true));
    fields.take(readText(values['firstName'], 'First name', { required: true, max: 80 }));
    fields.take(readText(values['lastName'], 'Last name', { required: true, max: 80 }));
    fields.take(readEnum(values['employmentStatus'], EMPLOYMENT_STATUSES, 'Employment status', 'ACTIVE'));
    if (values['departmentName'] && !lookups.departmentIdByName.has(lookupKey(values['departmentName']))) fields.add(`Department "${values['departmentName']}" does not exist.`);
    if (values['managerEmail'] && !lookups.userIdByEmail.has(lookupKey(values['managerEmail']))) fields.add(`Manager "${values['managerEmail']}" is not a user yet.`);
    if (!values['roleKey']) fields.add('Role is required.');
    else if (lookupKey(values['roleKey']) === BLOCKED_ROLE_KEY || lookupKey(values['roleKey']) === 'organisation administrator') fields.add('Administrators cannot be imported. Give the role in People after the import.');
    else if (!lookups.roleIdByKey.has(lookupKey(values['roleKey']))) fields.add(`Role "${values['roleKey']}" does not exist.`);
    const scope = fields.take(readEnum(values['scope'], SCOPES, 'Access scope'));
    if (scope === 'REGION') {
      if (!values['scopeCode']) fields.add('Region code is required for a region scope.');
      else if (!lookups.regionIdByCode.has(lookupKey(values['scopeCode']))) fields.add(`Region "${values['scopeCode']}" does not exist.`);
    }
    if (scope === 'CARE_HOME') {
      if (!values['scopeCode']) fields.add('Home code is required for a care home scope.');
      else if (!lookups.homeIdByCode.has(lookupKey(values['scopeCode']))) fields.add(`Care home "${values['scopeCode']}" does not exist. Import care homes first.`);
    }
    return fields.errors;
  },
  async commit({ tx, lookups }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      const scope = values['scope'].toUpperCase().replace(/[\s-]+/g, '_') as (typeof SCOPES)[number];
      const user = await tx.user.create({
        data: {
          organisationId: lookups.organisationId,
          email: values['email'].toLowerCase(),
          firstName: values['firstName'],
          lastName: values['lastName'],
          displayName: displayNameOf(values['firstName'], values['lastName']),
          jobTitle: values['jobTitle'] || null,
          employeeId: values['employeeId'] || null,
          phone: values['phone'] || null,
          departmentId: values['departmentName'] ? lookups.departmentIdByName.get(lookupKey(values['departmentName'])) : null,
          reportingManagerId: values['managerEmail'] ? lookups.userIdByEmail.get(lookupKey(values['managerEmail'])) : null,
          employmentStatus: (values['employmentStatus'] || 'ACTIVE').toUpperCase().replace(/[\s-]+/g, '_') as never,
          // No password and no invitation: the account stays INVITED until someone sends the invitation from People.
          accountStatus: 'INVITED',
          createdBy: IMPORT_CREATED_BY,
          assignments: {
            create: [
              {
                organisationId: lookups.organisationId,
                roleId: lookups.roleIdByKey.get(lookupKey(values['roleKey'])) as string,
                scopeType: scope,
                regionId: scope === 'REGION' ? lookups.regionIdByCode.get(lookupKey(values['scopeCode'])) : null,
                careHomeId: scope === 'CARE_HOME' ? lookups.homeIdByCode.get(lookupKey(values['scopeCode'])) : null,
              },
            ],
          },
        },
      });
      lookups.userIdByEmail.set(lookupKey(user.email), user.id);
      created.set(rowId, user.id);
    }
    return created;
  },
};

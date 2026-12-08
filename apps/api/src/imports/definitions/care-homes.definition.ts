import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, lookupKey, readDate, readEmail, readEnum, readInteger, readText, parseImportDate } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY } from '../constants/import.constants';

const REGISTRATION_STATUSES = ['PENDING', 'REGISTERED', 'SUSPENDED', 'DEREGISTERED'] as const;
const OPERATING_STATUSES = ['PRE_OPENING', 'OPEN', 'TEMPORARILY_CLOSED', 'CLOSED'] as const;
const CODE_PATTERN = /^[A-Za-z0-9-]{2,12}$/;

export const careHomeKey = (code: string): string => lookupKey(code);

export const CARE_HOMES_DEFINITION: ImportDefinition = {
  entity: 'CARE_HOMES',
  label: 'Care homes',
  description: 'Home profiles. Import regions first.',
  columns: [
    column('name', 'Home name', true, 'The name people will see.', 'Oakfield House'),
    column('code', 'Home code', true, 'A short unique code.', 'OAK'),
    column('regionCode', 'Region code', false, 'The code of an existing region.', 'SE'),
    column('address', 'Address', false, 'Street address.', '1 Oak Lane, Maidstone'),
    column('postcode', 'Postcode', false, '', 'ME14 1AA'),
    column('phone', 'Phone', false, '', '01622 000000'),
    column('email', 'Email', false, '', 'oakfield@example.org'),
    column('homeType', 'Home type', false, 'For example Residential, Nursing, Dementia care.', 'Residential'),
    column('serviceType', 'Service type', false, 'For example Older people.', 'Older people'),
    column('registeredBeds', 'Registered beds', false, 'Whole number.', '40'),
    column('operationalBeds', 'Operational beds', false, 'Whole number.', '38'),
    column('currentOccupancy', 'Current occupancy', false, 'Whole number.', '35'),
    column('locationRegistration', 'Location registration number', false, '', '1-123456789'),
    column('registeredProvider', 'Registered provider', false, '', 'CarePlus Paradise'),
    column('registrationStatus', 'Registration status', false, REGISTRATION_STATUSES.join(', ') + '. Defaults to PENDING.', 'REGISTERED'),
    column('registrationDate', 'Registration date', false, 'YYYY-MM-DD or DD/MM/YYYY.', '2019-04-01'),
    column('openingDate', 'Opening date', false, 'YYYY-MM-DD or DD/MM/YYYY.', '2015-09-14'),
    column('operatingStatus', 'Operating status', false, OPERATING_STATUSES.join(', ') + '. Defaults to OPEN.', 'OPEN'),
    column('managerEmail', 'Home manager email', false, 'An existing user.', 'manager@example.org'),
  ],
  duplicateKey: (values) => (values['code'] ? careHomeKey(values['code']) : null),
  validate(values, lookups) {
    const fields = new FieldCollector();
    fields.take(readText(values['name'], 'Home name', { required: true, max: 160 }));
    if (!values['code']) fields.add('Home code is required.');
    else fields.add(!CODE_PATTERN.test(values['code']) && 'Home code must be 2 to 12 letters, numbers or hyphens.');
    if (values['regionCode'] && !lookups.regionIdByCode.has(lookupKey(values['regionCode']))) fields.add(`Region "${values['regionCode']}" does not exist. Import regions first.`);
    fields.take(readEmail(values['email'], 'Email', false));
    for (const key of ['registeredBeds', 'operationalBeds', 'currentOccupancy']) fields.take(readInteger(values[key], key, { min: 0, max: 10000 }));
    fields.take(readEnum(values['registrationStatus'], REGISTRATION_STATUSES, 'Registration status', 'PENDING'));
    fields.take(readEnum(values['operatingStatus'], OPERATING_STATUSES, 'Operating status', 'OPEN'));
    fields.take(readDate(values['registrationDate'], 'Registration date', false));
    fields.take(readDate(values['openingDate'], 'Opening date', false));
    if (values['managerEmail'] && !lookups.userIdByEmail.has(lookupKey(values['managerEmail']))) fields.add(`Manager "${values['managerEmail']}" is not a user yet. Import people first, or leave this blank.`);
    return fields.errors;
  },
  async commit({ tx, lookups }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      const home = await tx.careHome.create({
        data: {
          organisationId: lookups.organisationId,
          name: values['name'],
          code: values['code'].toUpperCase(),
          regionId: values['regionCode'] ? lookups.regionIdByCode.get(lookupKey(values['regionCode'])) : null,
          address: values['address'] || null,
          postcode: values['postcode'] || null,
          phone: values['phone'] || null,
          email: values['email'] ? values['email'].toLowerCase() : null,
          homeType: values['homeType'] || null,
          serviceType: values['serviceType'] || null,
          registeredBeds: Number(values['registeredBeds'] || 0),
          operationalBeds: Number(values['operationalBeds'] || 0),
          currentOccupancy: Number(values['currentOccupancy'] || 0),
          locationRegistration: values['locationRegistration'] || null,
          registeredProvider: values['registeredProvider'] || null,
          registrationStatus: (values['registrationStatus'] || 'PENDING').toUpperCase().replace(/[\s-]+/g, '_') as never,
          operatingStatus: (values['operatingStatus'] || 'OPEN').toUpperCase().replace(/[\s-]+/g, '_') as never,
          registrationDate: values['registrationDate'] ? parseImportDate(values['registrationDate']) : null,
          openingDate: values['openingDate'] ? parseImportDate(values['openingDate']) : null,
          homeManagerId: values['managerEmail'] ? lookups.userIdByEmail.get(lookupKey(values['managerEmail'])) : null,
          createdBy: IMPORT_CREATED_BY,
        },
      });
      lookups.homeIdByCode.set(lookupKey(home.code), home.id);
      created.set(rowId, home.id);
    }
    return created;
  },
};

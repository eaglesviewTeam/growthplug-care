import { column, type ImportDefinition } from '../interfaces/import-definition.interface';
import { FieldCollector, lookupKey, readText } from '../helpers/import-field.helper';
import { IMPORT_CREATED_BY } from '../constants/import.constants';

const CODE_PATTERN = /^[A-Za-z0-9-]{2,12}$/;

export const regionKey = (code: string): string => lookupKey(code);

export const REGIONS_DEFINITION: ImportDefinition = {
  entity: 'REGIONS',
  label: 'Regions',
  description: 'The regional structure homes belong to.',
  columns: [
    column('name', 'Region name', true, 'The name people will see.', 'South East'),
    column('code', 'Region code', true, 'A short unique code of 2 to 12 letters, numbers or hyphens.', 'SE'),
    column('description', 'Description', false, 'Optional notes.', 'Kent, Surrey and Sussex'),
  ],
  duplicateKey: (values) => (values['code'] ? regionKey(values['code']) : null),
  validate(values) {
    const fields = new FieldCollector();
    fields.take(readText(values['name'], 'Region name', { required: true, max: 120 }));
    if (!values['code']) fields.add('Region code is required.');
    else fields.add(!CODE_PATTERN.test(values['code']) && 'Region code must be 2 to 12 letters, numbers or hyphens.');
    return fields.errors;
  },
  async commit({ tx, lookups }, rows) {
    const created = new Map<string, string>();
    for (const { rowId, values } of rows) {
      const region = await tx.region.create({
        data: { organisationId: lookups.organisationId, name: values['name'], code: values['code'].toUpperCase(), description: values['description'] || null, status: 'ACTIVE', createdBy: IMPORT_CREATED_BY },
      });
      lookups.regionIdByCode.set(lookupKey(region.code), region.id);
      created.set(rowId, region.id);
    }
    return created;
  },
};

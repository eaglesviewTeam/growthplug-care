import { DEFAULT_RISK_SCORING_MODEL, IMPORT_ENTITIES } from '@growthplug-care/shared-types';
import type { ImportEntity } from '@growthplug-care/shared-types';
import { IMPORT_DEFINITIONS } from '../definitions';
import type { ImportLookups } from '../interfaces/import-definition.interface';
import { parseCsv } from './csv.helper';
import { applyMapping, missingRequiredColumns, suggestMapping } from './import-mapping.helper';
import { buildTemplateCsv, buildTemplateWorkbook, type TemplateModel } from './import-template.helper';
import { lookupKey, readList } from './import-field.helper';
import { readUpload } from './spreadsheet.helper';
import { readWorkbook } from './xlsx-reader.helper';

const modelFor = (entity: ImportEntity): TemplateModel => {
  const definition = IMPORT_DEFINITIONS[entity];
  return { entityLabel: definition.label, description: definition.description, prerequisites: [], columns: definition.columns };
};

/** Lookups that know every person, home and region any template's example row mentions. */
function lookupsFromExamples(): ImportLookups {
  const keys = Object.fromEntries(IMPORT_ENTITIES.map((entity) => [entity, new Set<string>()])) as Record<ImportEntity, Set<string>>;
  const lookups: ImportLookups = {
    organisationId: 'org',
    importerId: 'me',
    regionIdByCode: new Map(),
    homeIdByCode: new Map(),
    userIdByEmail: new Map(),
    roleIdByKey: new Map(),
    departmentIdByName: new Map(),
    complianceCategoryIdByName: new Map(),
    incidentCategoryIdByName: new Map(),
    documentCategoryIdByName: new Map(),
    courseByCode: new Map(),
    existingKeys: keys,
    riskModel: DEFAULT_RISK_SCORING_MODEL,
  };
  for (const entity of IMPORT_ENTITIES) {
    for (const column of IMPORT_DEFINITIONS[entity].columns) {
      if (/email$/i.test(column.key)) lookups.userIdByEmail.set(lookupKey(column.example), 'user');
      if (column.key === 'careHomeCode' || column.key === 'careHomeCodes') for (const code of readList(column.example)) lookups.homeIdByCode.set(lookupKey(code), 'home');
      if (column.key === 'regionCode') lookups.regionIdByCode.set(lookupKey(column.example), 'region');
      if (column.key === 'roleKey') lookups.roleIdByKey.set(lookupKey(column.example), 'role');
      if (column.key === 'departmentName') lookups.departmentIdByName.set(lookupKey(column.example), 'department');
    }
  }
  lookups.homeIdByCode.set('oak', 'home');
  lookups.regionIdByCode.set('se', 'region');
  return lookups;
}

describe.each(IMPORT_ENTITIES)('the %s template', (entity) => {
  const definition = IMPORT_DEFINITIONS[entity];
  const model = modelFor(entity);

  it('uses headings the importer maps by itself, so nothing needs matching by hand', () => {
    const { headers } = parseCsv(buildTemplateCsv(model, false));
    const mapping = suggestMapping(definition.columns, headers);
    expect(Object.keys(mapping).sort()).toEqual(definition.columns.map((column) => column.key).sort());
    expect(missingRequiredColumns(definition.columns, mapping)).toEqual([]);
  });

  it('gives an example row that checks out with no errors (CSV and Excel agree)', () => {
    const csv = parseCsv(buildTemplateCsv(model, true));
    const workbook = readWorkbook(buildTemplateWorkbook(model, true));
    expect(workbook.sheetNames).toEqual(['Records', 'Instructions']);
    expect(workbook.sheetName).toBe('Records');
    expect(workbook.rows).toEqual([csv.headers, ...csv.rows].map((row) => definition.columns.map((_, index) => row[index] ?? '')));

    const mapping = suggestMapping(definition.columns, csv.headers);
    const values = applyMapping(definition.columns, mapping, Object.fromEntries(csv.headers.map((header, index) => [header, csv.rows[0][index] ?? ''])));
    expect(definition.validate(values, lookupsFromExamples())).toEqual([]);
  });

  it('lists every column on the Instructions sheet with its required flag', () => {
    const instructions = readWorkbook(buildTemplateWorkbook(model, false), { sheetName: 'Instructions' });
    const table = instructions.rows.filter((row) => definition.columns.some((column) => column.label === row[0]));
    expect(table).toHaveLength(definition.columns.length);
    definition.columns.forEach((column, index) => expect(table[index][1]).toBe(column.required ? 'Yes' : 'No'));
  });

  it('reads back through the upload reader the same from a blank workbook and a blank CSV', () => {
    const blankCsv = readUpload({ originalname: 'a.csv', buffer: Buffer.from(buildTemplateCsv(model, false)) });
    const blankXlsx = readUpload({ originalname: 'a.xlsx', buffer: buildTemplateWorkbook(model, false) });
    expect(blankXlsx.headers).toEqual(blankCsv.headers);
    expect(blankXlsx.rows).toEqual([]);
    expect(blankXlsx.sheetName).toBe('Records');
  });
});

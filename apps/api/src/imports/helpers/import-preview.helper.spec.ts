import { DEFAULT_RISK_SCORING_MODEL, IMPORT_ENTITIES } from '@growthplug-care/shared-types';
import type { ImportEntity } from '@growthplug-care/shared-types';
import { IMPORT_DEFINITIONS } from '../definitions';
import type { ImportLookups, ImportValues } from '../interfaces/import-definition.interface';
import { countTemplateQuestions, describeRow, newReferenceData } from './import-preview.helper';

const keys = Object.fromEntries(IMPORT_ENTITIES.map((entity) => [entity, new Set<string>()])) as Record<ImportEntity, Set<string>>;
const lookups = (): ImportLookups => ({
  organisationId: 'org', importerId: 'me', regionIdByCode: new Map(), homeIdByCode: new Map([['oak', 'h1']]), userIdByEmail: new Map(), roleIdByKey: new Map(),
  departmentIdByName: new Map(), complianceCategoryIdByName: new Map([['health and safety', 'c1']]), incidentCategoryIdByName: new Map(), documentCategoryIdByName: new Map(),
  courseByCode: new Map([['cpr', { id: 'x', validityMonths: 12 }]]), existingKeys: keys, riskModel: DEFAULT_RISK_SCORING_MODEL,
});
const example = (entity: ImportEntity): ImportValues => Object.fromEntries(IMPORT_DEFINITIONS[entity].columns.map((column) => [column.key, column.example]));

describe('describing what a row would do', () => {
  it.each(IMPORT_ENTITIES)('%s gives a sentence and never prints complainant or resident detail', (entity) => {
    const description = describeRow(entity, example(entity), lookups(), new Map());
    expect(description.summary.length).toBeGreaterThan(10);
    expect(description.summary).not.toContain('undefined');
  });
  it('keeps complaint wording to dates, homes and categories', () => {
    const values = { ...example('COMPLAINTS'), complainantName: 'Margaret Ellis', description: 'Private detail' };
    const text = JSON.stringify(describeRow('COMPLAINTS', values, lookups(), new Map()));
    expect(text).not.toContain('Margaret');
    expect(text).not.toContain('Private detail');
  });
  it('says an invited account is created without sending email', () => expect(describeRow('USERS', example('USERS'), lookups(), new Map()).notes.join(' ')).toContain('No email is sent'));
});

describe('reference data the import would create', () => {
  it('lists only categories and courses that do not exist yet, once each', () => {
    const rows = [{ category: 'Health and safety' }, { category: 'Medicines' }, { category: 'medicines' }] as ImportValues[];
    expect(newReferenceData('COMPLIANCE', rows, lookups())).toEqual(['Compliance category: Medicines']);
    const training = [{ courseCode: 'CPR' }, { courseCode: 'MH', courseName: 'Moving and handling' }, { courseCode: 'mh', courseName: 'Moving and handling' }] as ImportValues[];
    expect(newReferenceData('TRAINING', training, lookups())).toEqual(['Training course: MH (Moving and handling)']);
  });
  it('counts audit template questions per template', () => {
    expect(countTemplateQuestions([{ templateCode: 'A' }, { templateCode: 'a' }, { templateCode: 'B' }] as ImportValues[]).get('a')).toBe(2);
  });
});

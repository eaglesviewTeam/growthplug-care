import { IMPORT_DEFINITIONS } from '../definitions';
import { applyMapping, cleanMapping, missingRequiredColumns, suggestMapping } from './import-mapping.helper';

const columns = IMPORT_DEFINITIONS.REGIONS.columns;

describe('mapping', () => {
  it('suggests columns by key or label, ignoring case and punctuation', () => {
    expect(suggestMapping(columns, ['Region Name', 'CODE', 'Notes'])).toEqual({ name: 'Region Name', code: 'CODE' });
  });
  it('lists required columns still unmapped', () => expect(missingRequiredColumns(columns, { name: 'A' }).map((column) => column.key)).toEqual(['code']));
  it('applies the mapping and trims', () => expect(applyMapping(columns, { name: 'A', code: 'B' }, { A: ' South ', B: 'SE' })).toEqual({ name: 'South', code: 'SE', description: '' }));
  it('drops unknown targets and missing headers', () => expect(cleanMapping(columns, ['A'], { name: 'A', code: 'Z', nope: 'A' })).toEqual({ name: 'A' }));
});

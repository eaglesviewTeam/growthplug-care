import { inflateRawSync } from 'zlib';
import { buildWorkbook, columnLetter } from './xlsx.helper';
import { crc32 } from './zip.helper';

describe('columnLetter', () => {
  it('counts like a spreadsheet', () => {
    expect([0, 25, 26, 27, 701, 702].map(columnLetter)).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
  });
});

describe('crc32', () => {
  it('matches the standard check value', () => expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926));
});

describe('buildWorkbook', () => {
  const file = buildWorkbook({
    title: 'Test report',
    subtitle: 'Generated today',
    columns: [{ key: 'name', label: 'Name', kind: 'text' }, { key: 'score', label: 'Score', kind: 'percent' }],
    rows: [{ name: 'A & B <home>', score: 80 }, { name: '=1+1', score: null }],
    summary: [{ label: 'Rows', value: 2 }],
  });
  it('is a zip containing the spreadsheet parts', () => {
    expect(file.subarray(0, 4).toString('hex')).toBe('504b0304');
    expect(file.includes(Buffer.from('xl/worksheets/sheet1.xml'))).toBe(true);
  });
  it('can be read back, escaping markup and keeping formulas as text', () => {
    const start = file.indexOf(Buffer.from('xl/worksheets/sheet1.xml')) + 'xl/worksheets/sheet1.xml'.length;
    const size = file.readUInt32LE(start - 'xl/worksheets/sheet1.xml'.length - 30 + 18);
    const xml = inflateRawSync(file.subarray(start, start + size)).toString('utf8');
    expect(xml).toContain('A &amp; B &lt;home&gt;');
    expect(xml).toContain('t="inlineStr"');
    expect(xml).not.toContain('<f>');
  });
});

import { readUpload, uploadKind } from './spreadsheet.helper';
import { buildFixtureWorkbook } from './xlsx-fixture.helper';
import { SpreadsheetError } from './xlsx-reader.helper';

describe('choosing how to read an upload', () => {
  it('accepts CSV and xlsx names in any case', () => {
    expect(uploadKind('Homes.CSV')).toBe('csv');
    expect(uploadKind('homes.xlsx')).toBe('xlsx');
  });
  it('explains what to do with other spreadsheet formats', () => {
    expect(() => uploadKind('old.xls')).toThrow(/\.xlsx/);
    expect(() => uploadKind('book.xlsm')).toThrow(/Macro-enabled/);
    expect(() => uploadKind('picture.png')).toThrow(/CSV file or an Excel workbook/);
    expect(() => uploadKind('data.ods')).toThrow(SpreadsheetError);
  });
});

describe('the same records from CSV and from Excel', () => {
  const rows = [['Region name', 'Region code'], ['Yorkshire', 'YRK'], ['Wales', 'WLS']];
  it('give the same headings and rows', () => {
    const csv = readUpload({ originalname: 'r.csv', buffer: Buffer.from(rows.map((row) => row.join(',')).join('\r\n')) });
    const xlsx = readUpload({ originalname: 'r.xlsx', buffer: buildFixtureWorkbook([{ name: 'Regions', rows }]) });
    expect(xlsx.headers).toEqual(csv.headers);
    expect(xlsx.rows).toEqual(csv.rows);
    expect(xlsx.sheetNames).toEqual(['Regions']);
    expect(csv.sheetNames).toBeNull();
  });
  it('refuses binary data pretending to be CSV', () => {
    expect(() => readUpload({ originalname: 'x.csv', buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 1]) })).toThrow(/CSV text file/);
  });
});

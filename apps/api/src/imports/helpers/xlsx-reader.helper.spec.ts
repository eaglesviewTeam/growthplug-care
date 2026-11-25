import { deflateRawSync } from 'zlib';
import { createZip } from '../../reports/helpers/zip.helper';
import { buildFixtureWorkbook } from './xlsx-fixture.helper';
import { columnFromReference, formatShowsDate, looksLikeLegacyOffice, numberText, readWorkbook, serialToDateText, SpreadsheetError } from './xlsx-reader.helper';

const read = (rows: Parameters<typeof buildFixtureWorkbook>[0], options?: Parameters<typeof buildFixtureWorkbook>[1]) => readWorkbook(buildFixtureWorkbook(rows, options));

describe('reading an .xlsx workbook', () => {
  it('reads text, numbers and booleans from the first sheet', () => {
    const result = read([{ name: 'Records', rows: [['Name', 'Beds', 'Open'], ['Oakfield House', 40, true], ['Elm Grove', 12.5, false]] }]);
    expect(result.sheetName).toBe('Records');
    expect(result.rows).toEqual([['Name', 'Beds', 'Open'], ['Oakfield House', '40', 'TRUE'], ['Elm Grove', '12.5', 'FALSE']]);
  });

  it('reads shared strings the way Excel saves them, and the same text inline', () => {
    const rows = [{ name: 'Sheet1', rows: [['Heading A', 'Heading B'], ['one', 'two & three']] }];
    expect(read(rows, { sharedStrings: true }).rows).toEqual(read(rows).rows);
    expect(read(rows, { sharedStrings: true }).rows[1]).toEqual(['one', 'two & three']);
  });

  it('turns date serials into text the importer reads, in both date systems', () => {
    const when = new Date(Date.UTC(2026, 2, 31));
    expect(read([{ name: 'S', rows: [['Date'], [when]] }]).rows[1]).toEqual(['2026-03-31']);
    expect(read([{ name: 'S', rows: [['Date'], [when]] }], { date1904: true }).rows[1]).toEqual(['2026-03-31']);
    expect(read([{ name: 'S', rows: [['Date'], [new Date(Date.UTC(2026, 2, 31, 14, 30))]] }]).rows[1]).toEqual(['2026-03-31 14:30']);
  });

  it('keeps sparse rows and columns in place and skips blank rows', () => {
    const result = read([{ name: 'S', rows: [['A', 'B', 'C'], [], ['x', null, 'z'], [null, null, null], ['p', 'q', 'r']] }]);
    expect(result.rows).toEqual([['A', 'B', 'C'], ['x', '', 'z'], ['p', 'q', 'r']]);
  });

  it('uses the cached value of a formula and never evaluates it', () => {
    const result = read([{ name: 'S', rows: [['Total', 'Text'], [{ formula: 'SUM(A3:A9)', cached: 42 }, { formula: 'cmd|\' /C calc\'!A0', cached: 'safe' }]] }]);
    expect(result.rows[1]).toEqual(['42', 'safe']);
  });

  it('lists visible sheets, skips hidden ones and an empty first sheet, and can read a chosen sheet', () => {
    const sheets = [
      { name: 'Empty', rows: [] },
      { name: 'Secret', rows: [['hidden']], hidden: true },
      { name: 'Data', rows: [['H'], ['v']] },
      { name: 'More', rows: [['K'], ['w']] },
    ];
    const first = readWorkbook(buildFixtureWorkbook(sheets));
    expect(first.sheetNames).toEqual(['Empty', 'Data', 'More']);
    expect(first.sheetName).toBe('Data');
    expect(readWorkbook(buildFixtureWorkbook(sheets), { sheetName: 'More' }).rows).toEqual([['K'], ['w']]);
    expect(() => readWorkbook(buildFixtureWorkbook(sheets), { sheetName: 'Nope' })).toThrow(/no sheet called/);
    expect(() => readWorkbook(buildFixtureWorkbook(sheets), { sheetName: 'Secret' })).toThrow(/no sheet called/);
  });

  it('follows absolute relationship targets', () => {
    expect(read([{ name: 'S', rows: [['H'], ['v']] }], { absoluteTargets: true }).rows).toEqual([['H'], ['v']]);
  });

  it('enforces the row and column limits', () => {
    const wide = [{ name: 'S', rows: [Array.from({ length: 5 }, (_, index) => `c${index}`)] }];
    expect(() => readWorkbook(buildFixtureWorkbook(wide), { maxColumns: 3 })).toThrow(/more than 3 columns/);
    const tall = [{ name: 'S', rows: Array.from({ length: 6 }, (_, index) => [`r${index}`]) }];
    expect(() => readWorkbook(buildFixtureWorkbook(tall), { maxRows: 3 })).toThrow(/more than 3 rows/);
  });
});

describe('refusing files that are not safe or not spreadsheets', () => {
  it('refuses text, older Excel files and password-protected containers', () => {
    expect(() => readWorkbook(Buffer.from('Name,Code\r\nA,B'))).toThrow(SpreadsheetError);
    const legacy = Buffer.alloc(64);
    legacy.writeUInt32BE(0xd0cf11e0, 0);
    legacy.writeUInt32BE(0xa1b11ae1, 4);
    expect(looksLikeLegacyOffice(legacy)).toBe(true);
    expect(() => readWorkbook(legacy)).toThrow(/older .xls file or a password-protected/);
  });

  it('refuses macro-enabled workbooks', () => {
    const withMacros = buildFixtureWorkbook([{ name: 'S', rows: [['H'], ['v']] }], { extraFiles: [{ name: 'xl/vbaProject.bin', content: 'binary' }] });
    expect(() => readWorkbook(withMacros)).toThrow(/Macro-enabled/);
    const typed = buildFixtureWorkbook([{ name: 'S', rows: [['H']] }], { extraFiles: [{ name: '[Content_Types].xml', content: '<Types><Override ContentType="application/vnd.ms-excel.sheet.macroEnabled.main+xml"/></Types>' }] });
    expect(() => readWorkbook(typed)).toThrow(/Macro-enabled/);
  });

  it('refuses a zip that unpacks to far more than it weighs', () => {
    const bomb = createZip([{ name: 'xl/workbook.xml', content: Buffer.alloc(5 * 1024 * 1024, 'a') }]);
    expect(bomb.length).toBeLessThan(100 * 1024);
    expect(() => readWorkbook(bomb)).toThrow(/far more than its size/);
  });

  it('refuses entries that try to leave their folder', () => {
    const traversal = createZip([{ name: '../../evil.xml', content: Buffer.from('<x/>') }, { name: 'xl/workbook.xml', content: Buffer.from('<workbook/>') }]);
    expect(() => readWorkbook(traversal)).toThrow(/unsafe names/);
    const absolute = createZip([{ name: '/etc/passwd', content: Buffer.from('x') }]);
    expect(() => readWorkbook(absolute)).toThrow(/unsafe names/);
  });

  it('refuses a relationship target that climbs out of the package', () => {
    const files = buildFixtureWorkbook([{ name: 'S', rows: [['H']] }]);
    const broken = Buffer.from(files);
    expect(() => readWorkbook(broken)).not.toThrow();
    const escaping = createZip([
      { name: '_rels/.rels', content: Buffer.from('<Relationships><Relationship Id="rId1" Type="http://x/officeDocument" Target="../../xl/workbook.xml"/></Relationships>') },
      { name: 'xl/workbook.xml', content: Buffer.from('<workbook><sheets/></workbook>') },
    ]);
    expect(() => readWorkbook(escaping)).toThrow(SpreadsheetError);
  });

  it('refuses XML that declares entities', () => {
    const attack = buildFixtureWorkbook([{ name: 'S', rows: [['H']] }], { extraFiles: [{ name: 'xl/sharedStrings.xml', content: '<!DOCTYPE sst [<!ENTITY a "aaaa">]><sst><si><t>&a;</t></si></sst>' }] });
    expect(() => readWorkbook(attack)).toThrow(/not allowed/);
  });

  it('refuses encrypted entries and damaged archives', () => {
    const good = buildFixtureWorkbook([{ name: 'S', rows: [['H'], ['v']] }]);
    const encrypted = Buffer.from(good);
    // Set the "encrypted" flag on the first central directory entry.
    const central = encrypted.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    encrypted.writeUInt16LE(encrypted.readUInt16LE(central + 8) | 1, central + 8);
    expect(() => readWorkbook(encrypted)).toThrow(/password protected/);
    expect(() => readWorkbook(good.subarray(0, good.length - 40))).toThrow(SpreadsheetError);
    const corrupted = Buffer.from(good);
    // Flip a byte inside the packed data of the workbook part: the checksum no longer matches.
    const dataStart = corrupted.indexOf(Buffer.from('xl/workbook.xml')) + 'xl/workbook.xml'.length;
    corrupted[dataStart + 8] ^= 0xff;
    expect(() => readWorkbook(corrupted)).toThrow(SpreadsheetError);
  });

  it('does not trust an entry that lies about its size', () => {
    const real = Buffer.alloc(3 * 1024 * 1024, 'b');
    const archive = createZip([{ name: 'xl/workbook.xml', content: real }]);
    const central = archive.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    // Claim a tiny uncompressed size while the data inflates to 3 MB.
    archive.writeUInt32LE(100, central + 24);
    expect(() => readWorkbook(archive)).toThrow(SpreadsheetError);
    expect(deflateRawSync(real).length).toBeLessThan(real.length);
  });
});

describe('small helpers', () => {
  it('converts serials, including the 1900 leap-year quirk and times', () => {
    expect(serialToDateText(1)).toBe('1900-01-01');
    expect(serialToDateText(59)).toBe('1900-02-28');
    expect(serialToDateText(60)).toBe('1900-02-29');
    expect(serialToDateText(61)).toBe('1900-03-01');
    expect(serialToDateText(46112)).toBe('2026-03-31');
    expect(serialToDateText(46112.5)).toBe('2026-03-31 12:00');
    expect(serialToDateText(0.75)).toBe('18:00');
    expect(serialToDateText(0, true)).toBe('1904-01-01');
  });
  it('formats numbers without noise and finds date formats', () => {
    expect(numberText(40)).toBe('40');
    expect(numberText(0.1 + 0.2)).toBe('0.3');
    expect(formatShowsDate('dd/mm/yyyy')).toBe(true);
    expect(formatShowsDate('[$-409]d-mmm-yy;@')).toBe(true);
    expect(formatShowsDate('0.00')).toBe(false);
    expect(formatShowsDate('"day" 0')).toBe(false);
    expect(formatShowsDate('General')).toBe(false);
    expect(columnFromReference('A1')).toBe(0);
    expect(columnFromReference('AA10')).toBe(26);
  });
});

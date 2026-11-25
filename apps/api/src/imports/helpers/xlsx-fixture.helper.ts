import { createZip } from '../../reports/helpers/zip.helper';
import { columnLetter } from '../../reports/helpers/xlsx.helper';

/** A cell for the test workbook writer: text, number, boolean, a date (written as a serial number) or empty. */
export type FixtureCell = string | number | boolean | Date | null | { formula: string; cached: string | number };

export interface FixtureSheet {
  name: string;
  rows: FixtureCell[][];
  hidden?: boolean;
}

export interface FixtureOptions {
  /** Write text as shared strings (what Excel does) instead of inline strings. */
  sharedStrings?: boolean;
  date1904?: boolean;
  /** Extra files to put in the package, for example to test refusals. */
  extraFiles?: Array<{ name: string; content: string }>;
  /** Use a relationship target the way some tools write it, starting with a slash. */
  absoluteTargets?: boolean;
}

const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The serial number a spreadsheet stores for a date, in the 1900 system (with its leap-year quirk) or the 1904 system. */
export function dateToSerial(date: Date, date1904 = false): number {
  const base = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const serial = (date.getTime() - base) / 86_400_000;
  return !date1904 && serial < 61 ? serial - 1 : serial;
}

/**
 * Builds a small but real .xlsx file (a zip of XML parts) for tests. Dates use a date-formatted style, text uses
 * inline or shared strings, and formulas carry a cached value the way saved workbooks do.
 */
export function buildFixtureWorkbook(sheets: FixtureSheet[], options: FixtureOptions = {}): Buffer {
  const shared: string[] = [];
  const sharedIndex = (text: string) => {
    let index = shared.indexOf(text);
    if (index === -1) index = shared.push(text) - 1;
    return index;
  };
  const cellXml = (reference: string, value: FixtureCell): string => {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return `<c r="${reference}" s="1"><v>${dateToSerial(value, options.date1904)}</v></c>`;
    if (typeof value === 'number') return `<c r="${reference}"><v>${value}</v></c>`;
    if (typeof value === 'boolean') return `<c r="${reference}" t="b"><v>${value ? 1 : 0}</v></c>`;
    if (typeof value === 'object') return `<c r="${reference}"${typeof value.cached === 'string' ? ' t="str"' : ''}><f>${escapeXml(value.formula)}</f><v>${escapeXml(String(value.cached))}</v></c>`;
    if (options.sharedStrings) return `<c r="${reference}" t="s"><v>${sharedIndex(value)}</v></c>`;
    return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
  };
  const sheetXml = (rows: FixtureCell[][]) =>
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows
      .map((row, rowIndex) => `<row r="${rowIndex + 1}">${row.map((value, columnIndex) => cellXml(`${columnLetter(columnIndex)}${rowIndex + 1}`, value)).join('')}</row>`)
      .join('')}</sheetData></worksheet>`;

  const prefix = options.absoluteTargets ? '/xl/' : '';
  const files: Array<{ name: string; xml: string }> = [
    { name: '[Content_Types].xml', xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>' },
    { name: '_rels/.rels', xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${options.date1904 ? '<workbookPr date1904="1"/>' : ''}<sheets>${sheets.map((sheet, index) => `<sheet name="${escapeXml(sheet.name)}" sheetId="${index + 1}"${sheet.hidden ? ' state="hidden"' : ''} r:id="rId${index + 1}"/>`).join('')}</sheets></workbook>` },
    {
      name: 'xl/_rels/workbook.xml.rels',
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="${prefix}worksheets/sheet${index + 1}.xml"/>`).join('')}<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="${prefix}styles.xml"/><Relationship Id="rIdStrings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="${prefix}sharedStrings.xml"/></Relationships>`,
    },
    // Style 0 is General, style 1 is the built-in date format (14).
    { name: 'xl/styles.xml', xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>' },
    ...sheets.map((sheet, index) => ({ name: `xl/worksheets/sheet${index + 1}.xml`, xml: sheetXml(sheet.rows) })),
  ];
  // Shared strings are collected while the sheets are written, so this part is added last.
  files.push({ name: 'xl/sharedStrings.xml', xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${shared.length}" uniqueCount="${shared.length}">${shared.map((text) => `<si><t xml:space="preserve">${escapeXml(text)}</t></si>`).join('')}</sst>` });
  for (const extra of options.extraFiles ?? []) files.push({ name: extra.name, xml: extra.content });
  return createZip(files.map((file) => ({ name: file.name, content: Buffer.from(file.xml, 'utf8') })));
}

import type { ImportColumn } from '../interfaces/import-definition.interface';
import { columnLetter } from '../../reports/helpers/xlsx.helper';
import { createZip } from '../../reports/helpers/zip.helper';
import { toCsv } from './csv.helper';

export interface TemplateModel {
  entityLabel: string;
  description: string;
  prerequisites: string[];
  columns: ImportColumn[];
}

// Control characters other than tab, line feed and carriage return are not allowed in XML.
// eslint-disable-next-line no-control-regex
const ILLEGAL_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;
const escapeXml = (text: string) => text.replace(ILLEGAL_XML, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type SheetCell = { text: string; bold?: boolean; wrap?: boolean };

/** Always written as text, so "01234" and "40" come back exactly as typed and nothing is read as a formula. */
function cellXml(reference: string, cell: SheetCell): string {
  if (cell.text === '') return '';
  const style = cell.bold ? 1 : cell.wrap ? 2 : 0;
  return `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell.text)}</t></is></c>`;
}

function sheetXml(rows: SheetCell[][], widths: number[], freezeHeader: boolean): string {
  const body = rows.map((row, rowIndex) => `<row r="${rowIndex + 1}">${row.map((cell, columnIndex) => cellXml(`${columnLetter(columnIndex)}${rowIndex + 1}`, cell)).join('')}</row>`).join('');
  const columns = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('');
  const view = freezeHeader ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${view}<cols>${columns}</cols><sheetData>${body}</sheetData></worksheet>`;
}

const STYLES_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs></styleSheet>';

/** The CSV a person fills in: the headings, and optionally one example row. */
export function buildTemplateCsv(model: TemplateModel, withExample: boolean): string {
  return toCsv(model.columns.map((column) => column.label), withExample ? [model.columns.map((column) => column.example)] : []);
}

/** The headings of the template, in order: exactly what the importer's column matching looks for. */
export const templateHeadings = (columns: ImportColumn[]): string[] => columns.map((column) => column.label);

/**
 * An .xlsx template: sheet 1 "Records" holds the headings (and an example row on request), sheet 2 "Instructions"
 * lists every column with whether it is required, what to enter and an example. Every cell is text, so codes with
 * leading zeros and dates written as 2026-03-31 stay exactly as typed.
 */
export function buildTemplateWorkbook(model: TemplateModel, withExample: boolean): Buffer {
  const records: SheetCell[][] = [model.columns.map((column) => ({ text: column.label, bold: true }))];
  if (withExample) records.push(model.columns.map((column) => ({ text: column.example })));
  const instructionRows: SheetCell[][] = [
    [{ text: `How to fill in the ${model.entityLabel.toLowerCase()} sheet`, bold: true }],
    [{ text: model.description, wrap: true }],
    ...(model.prerequisites.length ? [[{ text: `Import these first if they are not in the system yet: ${model.prerequisites.join(', ')}.`, wrap: true }]] : []),
    [{ text: 'Keep the headings on the Records sheet exactly as they are, one record per row, starting on row 2. Columns marked Yes under Required must be filled in on every row. Dates can be written 2026-03-31 or 31/03/2026. Leave a cell empty for "not known". Do not type formulas.', wrap: true }],
    [],
    [{ text: 'Column heading', bold: true }, { text: 'Required', bold: true }, { text: 'What to enter', bold: true }, { text: 'Example', bold: true }],
    ...model.columns.map((column) => [{ text: column.label }, { text: column.required ? 'Yes' : 'No' }, { text: column.description || 'Free text.', wrap: true }, { text: column.example, wrap: true }]),
  ];
  const recordWidths = model.columns.map((column) => Math.max(14, Math.min(40, column.label.length + 6)));
  const files = [
    { name: '[Content_Types].xml', xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { name: '_rels/.rels', xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Records" sheetId="1" r:id="rId1"/><sheet name="Instructions" sheetId="2" r:id="rId2"/></sheets></workbook>' },
    { name: 'xl/_rels/workbook.xml.rels', xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/styles.xml', xml: STYLES_XML },
    { name: 'xl/worksheets/sheet1.xml', xml: sheetXml(records, recordWidths, true) },
    { name: 'xl/worksheets/sheet2.xml', xml: sheetXml(instructionRows, [28, 10, 60, 34], false) },
  ];
  return createZip(files.map((file) => ({ name: file.name, content: Buffer.from(file.xml, 'utf8') })));
}

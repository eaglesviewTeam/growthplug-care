import PDFDocument from 'pdfkit';
import type { ReportCell, ReportColumn, ReportRow, ReportSummaryItem } from '@growthplug-care/shared-types';

export interface PdfReportModel {
  organisationName: string;
  title: string;
  subtitle: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  summary: ReportSummaryItem[];
  note?: string | null;
}

const MARGIN = 36;
const COLOURS = { ink: '#1f2a24', muted: '#66736b', brand: '#1f6f4a', line: '#d9dfda', soft: '#f1f5f2' };
const ROW_HEIGHT = 20;

const display = (value: ReportCell, kind: ReportColumn['kind']): string => {
  if (value === null || value === undefined || value === '') return '—';
  return kind === 'percent' && typeof value === 'number' ? `${value}%` : String(value);
};

/** Relative widths: text columns get more room than numbers and dates. */
export function columnWidths(columns: ReportColumn[], total: number): number[] {
  const weights = columns.map((column) => (column.kind === 'text' ? 2.4 : column.kind === 'date' ? 1.3 : 1));
  const sum = weights.reduce((left, right) => left + right, 0) || 1;
  return weights.map((weight) => (weight / sum) * total);
}

/** A landscape A4 table in the same style as the audit report. */
export function renderReportPdf(model: PdfReportModel): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: MARGIN, bufferPages: true, info: { Title: model.title, Author: model.organisationName } });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const width = doc.page.width - MARGIN * 2;
  const bottom = () => doc.page.height - MARGIN - 18;

  doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(model.organisationName.toUpperCase(), MARGIN, MARGIN);
  doc.font('Helvetica-Bold').fontSize(18).fillColor(COLOURS.ink).text(model.title);
  doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(model.subtitle, { width });
  doc.moveDown(0.6);

  if (model.summary.length) {
    const tileWidth = Math.min(150, width / model.summary.length);
    const top = doc.y;
    model.summary.slice(0, Math.floor(width / tileWidth)).forEach((item, index) => {
      const x = MARGIN + index * tileWidth;
      doc.roundedRect(x, top, tileWidth - 8, 40, 6).fillColor(COLOURS.soft).fill();
      doc.font('Helvetica-Bold').fontSize(14).fillColor(COLOURS.brand).text(String(item.value), x + 8, top + 6, { width: tileWidth - 24, lineBreak: false, ellipsis: true });
      doc.font('Helvetica').fontSize(7).fillColor(COLOURS.muted).text(item.label.toUpperCase(), x + 8, top + 26, { width: tileWidth - 24, lineBreak: false, ellipsis: true });
    });
    doc.y = top + 52;
  }

  const widths = columnWidths(model.columns, width);
  const drawHeader = () => {
    const top = doc.y;
    doc.rect(MARGIN, top, width, ROW_HEIGHT).fillColor(COLOURS.brand).fill();
    let x = MARGIN;
    model.columns.forEach((column, index) => {
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff').text(column.label, x + 4, top + 6, { width: widths[index] - 8, lineBreak: false, ellipsis: true });
      x += widths[index];
    });
    doc.y = top + ROW_HEIGHT;
  };
  drawHeader();
  model.rows.forEach((row, rowIndex) => {
    if (doc.y + ROW_HEIGHT > bottom()) {
      doc.addPage();
      doc.y = MARGIN;
      drawHeader();
    }
    const top = doc.y;
    if (rowIndex % 2 === 1) doc.rect(MARGIN, top, width, ROW_HEIGHT).fillColor(COLOURS.soft).fill();
    let x = MARGIN;
    model.columns.forEach((column, index) => {
      doc.font('Helvetica').fontSize(8).fillColor(COLOURS.ink).text(display(row[column.key] ?? null, column.kind), x + 4, top + 6, { width: widths[index] - 8, lineBreak: false, ellipsis: true });
      x += widths[index];
    });
    doc.moveTo(MARGIN, top + ROW_HEIGHT).lineTo(MARGIN + width, top + ROW_HEIGHT).strokeColor(COLOURS.line).lineWidth(0.5).stroke();
    doc.y = top + ROW_HEIGHT;
  });
  if (!model.rows.length) doc.font('Helvetica').fontSize(10).fillColor(COLOURS.muted).text('No records match these filters.', MARGIN, doc.y + 8);
  if (model.note) doc.font('Helvetica-Oblique').fontSize(8).fillColor(COLOURS.muted).text(model.note, MARGIN, doc.y + 8, { width });

  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index++) {
    doc.switchToPage(range.start + index);
    doc.font('Helvetica').fontSize(8).fillColor(COLOURS.muted).text(`Page ${index + 1} of ${range.count}`, MARGIN, doc.page.height - MARGIN - 6, { width, align: 'right', lineBreak: false });
  }
  doc.end();
  return finished;
}

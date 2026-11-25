import PDFDocument from 'pdfkit';
import type { ManagementReportReference, ManagementReportSection } from '@growthplug-care/shared-types';
import { AI_REVIEW_NOTICE } from '../constants/intelligence.constants';

const MARGIN = 50;
const COLOURS = { ink: '#1f2a24', muted: '#66736b', brand: '#1f6f4a', line: '#d9dfda', warn: '#a35f00' };

export interface ReportPdfModel {
  organisationName: string;
  title: string;
  scopeLabel: string;
  generatedAt: Date;
  sections: ManagementReportSection[];
  references: ManagementReportReference[];
}

const longDate = (value: Date) => value.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** A plain, readable PDF of a draft report. The draft notice is printed on the first page and the footer of every page. */
export function renderReportPdf(model: ReportPdfModel): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN, bufferPages: true, info: { Title: model.title, Author: model.organisationName } });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const width = doc.page.width - MARGIN * 2;
  const ensure = (height: number) => {
    if (doc.y + height > doc.page.height - MARGIN - 20) doc.addPage();
  };

  doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(model.organisationName.toUpperCase());
  doc.font('Helvetica-Bold').fontSize(20).fillColor(COLOURS.ink).text(model.title);
  doc.font('Helvetica').fontSize(10).fillColor(COLOURS.muted).text(`${model.scopeLabel} · ${longDate(model.generatedAt)}`);
  doc.moveDown(0.6).font('Helvetica-Bold').fontSize(9).fillColor(COLOURS.warn).text(`DRAFT FOR REVIEW. ${AI_REVIEW_NOTICE}`, { width });

  for (const section of model.sections) {
    ensure(70);
    doc.moveDown(0.8).font('Helvetica-Bold').fontSize(13).fillColor(COLOURS.brand).text(section.heading, MARGIN, doc.y, { width });
    doc.moveTo(MARGIN, doc.y + 2).lineTo(MARGIN + width, doc.y + 2).strokeColor(COLOURS.line).lineWidth(1).stroke();
    doc.moveDown(0.5).font('Helvetica').fontSize(10.5).fillColor(COLOURS.ink).text(section.body, MARGIN, doc.y, { width });
    if (section.figures.length) {
      doc.moveDown(0.4);
      for (const entry of section.figures) {
        ensure(16);
        const top = doc.y;
        doc.font('Helvetica').fontSize(9.5).fillColor(COLOURS.muted).text(entry.label, MARGIN, top, { width: width * 0.7 });
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor(COLOURS.ink).text(String(entry.value), MARGIN + width * 0.7, top, { width: width * 0.3, align: 'right' });
        doc.y = Math.max(doc.y, top + 14);
      }
    }
  }

  if (model.references.length) {
    ensure(60);
    doc.moveDown(1).font('Helvetica-Bold').fontSize(11).fillColor(COLOURS.brand).text('Where to check the figures', MARGIN, doc.y, { width });
    doc.font('Helvetica').fontSize(9.5).fillColor(COLOURS.ink);
    for (const reference of model.references) doc.text(`${reference.label}: ${reference.link}`, MARGIN, doc.y, { width });
  }

  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index++) {
    doc.switchToPage(range.start + index);
    doc.font('Helvetica').fontSize(8).fillColor(COLOURS.muted).text(`Draft for review · page ${index + 1} of ${range.count}`, MARGIN, doc.page.height - MARGIN + 6, { width, align: 'center', lineBreak: false });
  }
  doc.end();
  return finished;
}

import PDFDocument from 'pdfkit';
import { DOSE_REASON_LABELS, DOSE_STATUS_LABELS } from '@growthplug-care/shared-types';
import type { MedicationChart } from '@growthplug-care/shared-types';

const MARGIN = 40;
const COLOURS = { ink: '#0b1b4a', muted: '#55608a', line: '#dde3f2', warn: '#a35f00' };
const COLUMNS = [
  { key: 'when', label: 'Due', width: 92 },
  { key: 'medicine', label: 'Medicine', width: 130 },
  { key: 'status', label: 'Status', width: 62 },
  { key: 'by', label: 'Recorded by', width: 96 },
  { key: 'detail', label: 'Detail', width: 135 },
] as const;

export interface MedicationChartPdfModel {
  organisationName: string;
  homeName: string | null;
  chart: MedicationChart;
  printedBy: string;
  printedAt: Date;
}

const when = (iso: string, timeZone: string) => new Date(iso).toLocaleString('en-GB', { timeZone, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/** A printable medication chart for one resident and period, in the order the doses fell due. */
export function renderMedicationChartPdf(model: MedicationChartPdfModel): Promise<Buffer> {
  const { chart } = model;
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN, bufferPages: true, info: { Title: `Medication chart ${chart.from} to ${chart.to}`, Author: model.organisationName } });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const left = MARGIN;
  const row = (cells: string[], bold = false) => {
    const height = Math.max(...cells.map((text, index) => doc.heightOfString(text, { width: COLUMNS[index].width - 4 }))) + 6;
    if (doc.y + height > doc.page.height - MARGIN - 20) doc.addPage();
    const top = doc.y;
    let x = left;
    cells.forEach((text, index) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8).fillColor(COLOURS.ink).text(text, x, top + 2, { width: COLUMNS[index].width - 4 });
      x += COLUMNS[index].width;
    });
    doc.moveTo(left, top + height).lineTo(left + COLUMNS.reduce((sum, column) => sum + column.width, 0), top + height).strokeColor(COLOURS.line).stroke();
    doc.y = top + height;
  };

  doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(`${model.organisationName.toUpperCase()}${model.homeName ? ` · ${model.homeName}` : ''}`);
  doc.font('Helvetica-Bold').fontSize(18).fillColor(COLOURS.ink).text('Medication administration record');
  doc.font('Helvetica').fontSize(10).fillColor(COLOURS.muted).text(`${chart.residentName} · ${chart.from} to ${chart.to}`);
  doc.moveDown(0.8);

  row(COLUMNS.map((column) => column.label), true);
  for (const dose of chart.doses) {
    const record = dose.record;
    const detail = [record?.doseGiven, record?.reason ? DOSE_REASON_LABELS[record.reason] : '', record?.isLate ? 'late' : '', record?.isLateEntry && !record.correctsId ? 'late entry' : '', record?.correctsId ? `corrected: ${record.correctionReason ?? ''}` : '', record?.note ?? ''].filter(Boolean).join('; ');
    row([when(dose.dueAt, chart.timezone), `${dose.medicationName}${dose.dose ? ` ${dose.dose}` : ''}`, DOSE_STATUS_LABELS[dose.status], record ? `${record.recordedByName}${record.witnessName ? ` / ${record.witnessName}` : ''}` : '', detail]);
  }
  if (!chart.doses.length) doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text('No scheduled doses in this period.');

  if (chart.asNeededRecords.length) {
    doc.moveDown(1).font('Helvetica-Bold').fontSize(11).fillColor(COLOURS.ink).text('As-needed doses');
    doc.moveDown(0.3);
    for (const record of chart.asNeededRecords.filter((entry) => !entry.isSuperseded)) {
      doc.font('Helvetica').fontSize(8).fillColor(COLOURS.ink).text(`${when(record.recordedAt, chart.timezone)} · ${record.medicationName} · ${record.recordedByName} · ${record.note ?? ''}${record.effect ? ` (effect: ${record.effect})` : ''}`, left, doc.y, { width: 520 });
    }
  }

  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index++) {
    doc.switchToPage(range.start + index);
    doc.font('Helvetica').fontSize(7).fillColor(COLOURS.muted).text(`Printed by ${model.printedBy} on ${model.printedAt.toISOString().slice(0, 10)}. Entries are never changed; corrections are shown beside the entry they replace. Page ${index + 1} of ${range.count}.`, left, doc.page.height - MARGIN, { width: 520, lineBreak: false });
  }
  doc.end();
  return finished;
}

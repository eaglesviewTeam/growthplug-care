import PDFDocument from 'pdfkit';
import { CQC_RATING_LABELS, type CqcOverviewRegulation, type CqcRating, type FrameworkPerformanceRow } from '@growthplug-care/shared-types';
import {
  CQC_REPORT_COLOURS as COLOURS,
  CQC_REPORT_DISCLAIMER,
  CQC_REPORT_DOMAIN_LABELS,
  CQC_REPORT_HEADER_HEIGHT,
  CQC_REPORT_MARGIN as MARGIN,
  CQC_REPORT_POSITIONS,
  CQC_REPORT_RATING_COLOURS,
} from '../constants/cqc-report.constants';
import type { CqcReportCell, CqcReportColumn, CqcReportModel, CqcReportTile } from '../interfaces/cqc-report.interface';

const CELL_PADDING = 6;
const BADGE_HEIGHT = 15;

const longDate = (value: string | Date) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const ratingLabel = (rating: CqcRating | null, fallback = 'Not rated') => (rating ? CQC_RATING_LABELS[rating] : fallback);
const ratingColour = (rating: CqcRating | null) => (rating ? CQC_REPORT_RATING_COLOURS[rating] : COLOURS.neutral);
const ratingBadge = (rating: CqcRating | null, fallback?: string): CqcReportCell => ({ badge: ratingLabel(rating, fallback), colour: ratingColour(rating) });
const countColour = (count: number, colour: string) => (count ? colour : COLOURS.good);

/** Regulation references in number order, so 9 and 9A come before 10 and 20A follows 20. */
export function sortRegulations(regulations: CqcOverviewRegulation[]): CqcOverviewRegulation[] {
  const key = (reference: string) => {
    const match = reference.match(/(\d+)\s*([A-Z]*)/i);
    return match ? { number: Number(match[1]), suffix: match[2].toUpperCase() } : { number: Number.MAX_SAFE_INTEGER, suffix: reference };
  };
  return [...regulations].sort((first, second) => {
    const a = key(first.reference);
    const b = key(second.reference);
    return a.number - b.number || a.suffix.localeCompare(b.suffix);
  });
}

/** Renders the CQC overview as a PDF a manager can hand to a board or an inspector. */
export function renderCqcReport(model: CqcReportModel): Promise<Buffer> {
  const { overview, indicative } = model;
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN, bufferPages: true, info: { Title: 'CQC report', Author: model.organisationName } });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const width = doc.page.width - MARGIN * 2;
  const bottomLimit = () => doc.page.height - MARGIN - 24;
  const ensure = (height: number) => {
    if (doc.y + height > bottomLimit()) {
      doc.addPage();
      return true;
    }
    return false;
  };

  const tinted = (colour: string, draw: () => void) => {
    doc.save().fillColor(colour).fillOpacity(0.12);
    draw();
    doc.fill().restore();
  };

  /** A rounded badge with a tinted background, returning its width. */
  const badge = (text: string, colour: string, x: number, y: number, size = 8.5) => {
    doc.font('Helvetica-Bold').fontSize(size);
    const badgeWidth = doc.widthOfString(text) + 14;
    const height = size + 6.5;
    tinted(colour, () => doc.roundedRect(x, y, badgeWidth, height, height / 2));
    doc.fillColor(colour).text(text, x, y + 3.6, { width: badgeWidth, align: 'center', lineBreak: false });
    return badgeWidth;
  };

  const paragraph = (text: string, options: { muted?: boolean; size?: number } = {}) => {
    doc.font('Helvetica').fontSize(options.size ?? 9.5).fillColor(options.muted ? COLOURS.muted : COLOURS.text).text(text, MARGIN, doc.y, { width, lineGap: 1.5 });
  };

  /** A section heading; `reserve` keeps it on the same page as the start of what follows. */
  const heading = (title: string, subtitle?: string, reserve = 70) => {
    ensure(reserve);
    doc.moveDown(1.1);
    const top = doc.y;
    doc.rect(MARGIN, top + 1, 3, 13).fillColor(COLOURS.brand).fill();
    doc.font('Helvetica-Bold').fontSize(13).fillColor(COLOURS.ink).text(title, MARGIN + 10, top, { width: width - 10 });
    if (subtitle) doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(subtitle, MARGIN + 10, doc.y + 1, { width: width - 10, lineGap: 1 });
    doc.y += 8;
  };

  const tiles = (entries: CqcReportTile[]) => {
    const gap = 8;
    const tileWidth = (width - gap * (entries.length - 1)) / entries.length;
    const textWidth = tileWidth - 18;
    doc.font('Helvetica').fontSize(7);
    const labelHeight = Math.max(...entries.map((entry) => doc.heightOfString(entry.label.toUpperCase(), { width: textWidth })));
    const height = 46 + labelHeight;
    ensure(height + 6);
    const top = doc.y;
    entries.forEach((entry, index) => {
      const x = MARGIN + index * (tileWidth + gap);
      doc.roundedRect(x, top, tileWidth, height, 6).fillColor(COLOURS.soft).fill();
      doc.rect(x, top + 10, 2.5, height - 20).fillColor(entry.colour ?? COLOURS.brand).fill();
      doc.font('Helvetica').fontSize(7).fillColor(COLOURS.muted).text(entry.label.toUpperCase(), x + 12, top + 10, { width: textWidth });
      const long = entry.value.length > 6;
      doc.font('Helvetica-Bold').fontSize(long ? 11 : 20).fillColor(entry.colour ?? COLOURS.ink).text(entry.value, x + 12, top + 15 + labelHeight, { width: textWidth });
    });
    doc.y = top + height + 6;
  };

  const cellHeight = (cell: CqcReportCell, cellWidth: number) => {
    if ('text' in cell) return doc.font(cell.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).heightOfString(cell.text || ' ', { width: cellWidth - CELL_PADDING * 2, lineGap: 1 });
    if ('badge' in cell) return BADGE_HEIGHT;
    return 20;
  };

  const drawCell = (cell: CqcReportCell, x: number, y: number, cellWidth: number) => {
    const inner = cellWidth - CELL_PADDING * 2;
    if ('text' in cell) {
      doc.font(cell.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(cell.muted ? COLOURS.muted : COLOURS.text).text(cell.text, x + CELL_PADDING, y, { width: inner, lineGap: 1 });
    } else if ('badge' in cell) {
      badge(cell.badge, cell.colour, x + CELL_PADDING, y - 2);
    } else {
      doc.roundedRect(x + CELL_PADDING, y + 2, inner, 5, 2.5).fillColor(COLOURS.line).fill();
      if (cell.bar > 0) doc.roundedRect(x + CELL_PADDING, y + 2, Math.max(5, inner * Math.min(cell.bar, 1)), 5, 2.5).fillColor(cell.colour).fill();
      doc.font('Helvetica').fontSize(8).fillColor(COLOURS.muted).text(cell.label, x + CELL_PADDING, y + 10, { width: inner, lineBreak: false });
    }
  };

  /** Draws a table, repeating its header after a page break. A table short enough for one page is kept together. */
  function table<Row>(columns: Array<CqcReportColumn<Row>>, rows: Row[], keepTogether = false) {
    const widths = columns.map((column) => column.share * width);
    const rowHeights = rows.map((row) => Math.max(...columns.map((column, index) => cellHeight(column.cell(row), widths[index]))) + 14);
    const drawHeader = () => {
      const top = doc.y;
      doc.rect(MARGIN, top, width, 20).fillColor(COLOURS.ink).fill();
      let x = MARGIN;
      columns.forEach((column, index) => {
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLOURS.white).text(column.header.toUpperCase(), x + CELL_PADDING, top + 7, { width: widths[index] - CELL_PADDING * 2, lineBreak: false });
        x += widths[index];
      });
      doc.y = top + 20;
    };
    const total = 20 + rowHeights.reduce((sum, height) => sum + height, 0);
    ensure(keepTogether && total < bottomLimit() - MARGIN ? total : 50);
    drawHeader();
    rows.forEach((row, rowIndex) => {
      const cells = columns.map((column) => column.cell(row));
      const height = rowHeights[rowIndex];
      if (ensure(height)) drawHeader();
      const top = doc.y;
      if (rowIndex % 2 === 1) doc.rect(MARGIN, top, width, height).fillColor(COLOURS.soft).fill();
      let x = MARGIN;
      cells.forEach((cell, index) => {
        drawCell(cell, x, top + 7, widths[index]);
        x += widths[index];
      });
      doc.moveTo(MARGIN, top + height).lineTo(MARGIN + width, top + height).strokeColor(COLOURS.line).lineWidth(0.6).stroke();
      doc.y = top + height;
    });
    doc.x = MARGIN;
  }

  // ── header band ─────────────────────────────────────────────────────────────
  doc.rect(0, 0, doc.page.width, CQC_REPORT_HEADER_HEIGHT).fillColor(COLOURS.ink).fill();
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(COLOURS.headerMuted).text(model.organisationName.toUpperCase(), MARGIN, 34, { width, characterSpacing: 0.8 });
  doc.font('Helvetica-Bold').fontSize(24).fillColor(COLOURS.white).text('CQC report', MARGIN, 50, { width });
  doc.font('Helvetica').fontSize(10).fillColor(COLOURS.headerMuted).text(`${model.scopeName}  ·  Generated ${longDate(model.generatedAt)}`, MARGIN, 82, { width });
  doc.y = CQC_REPORT_HEADER_HEIGHT + 18;

  const noteTop = doc.y;
  doc.font('Helvetica').fontSize(8.5);
  const noteHeight = doc.heightOfString(CQC_REPORT_DISCLAIMER, { width: width - 24 }) + 14;
  tinted(COLOURS.warn, () => doc.roundedRect(MARGIN, noteTop, width, noteHeight, 5));
  doc.fillColor(COLOURS.warn).text(CQC_REPORT_DISCLAIMER, MARGIN + 12, noteTop + 7, { width: width - 24 });
  doc.y = noteTop + noteHeight;

  // ── at a glance ─────────────────────────────────────────────────────────────
  heading('At a glance');
  const approved = overview.latestApproved;
  const official = overview.latestOfficial;
  tiles([
    { label: 'Latest CQC rating', value: official ? ratingLabel(official.overallRating as CqcRating) : 'None', colour: official ? ratingColour(official.overallRating as CqcRating) : COLOURS.neutral },
    { label: 'Approved inspection', value: approved ? ratingLabel(approved.overall.rating) : 'None', colour: ratingColour(approved?.overall.rating ?? null) },
    { label: 'Register indication', value: ratingLabel(indicative.overall), colour: ratingColour(indicative.overall) },
    { label: 'Open actions', value: String(overview.improvementActions.open), colour: countColour(overview.improvementActions.overdue, COLOURS.bad) },
  ]);
  if (official) paragraph(`The latest official CQC inspection was at ${official.careHomeName} on ${longDate(official.inspectedAt)}.`, { muted: true, size: 8.5 });

  // ── approved inspection ─────────────────────────────────────────────────────
  heading('Approved inspection', 'The most recent inspection that was reviewed and approved, rated with your rating rules.');
  if (approved) {
    const overallExplanation = approved.overall.explanation.join(' ');
    doc.font('Helvetica').fontSize(9);
    const explanationHeight = overallExplanation ? doc.heightOfString(overallExplanation, { width: width - 32 }) + 8 : 0;
    const cardHeight = 70 + explanationHeight;
    ensure(cardHeight);
    const top = doc.y;
    doc.roundedRect(MARGIN, top, width, cardHeight, 8).fillColor(COLOURS.soft).fill();
    doc.font('Helvetica').fontSize(7.5).fillColor(COLOURS.muted).text('OVERALL', MARGIN + 16, top + 14, { characterSpacing: 0.3 });
    badge(ratingLabel(approved.overall.rating), ratingColour(approved.overall.rating), MARGIN + 16, top + 28, 11);
    const facts: Array<[string, string]> = [
      ['Inspection', approved.name],
      ['Care home', approved.careHomeName],
      ['Approved', longDate(approved.decidedAt)],
      ['Rating rules', `Version ${approved.methodologyVersion}`],
    ];
    const factWidth = (width - 170) / 2;
    facts.forEach(([label, value], index) => {
      const x = MARGIN + 170 + (index % 2) * factWidth;
      const y = top + 12 + Math.floor(index / 2) * 26;
      doc.font('Helvetica').fontSize(7.5).fillColor(COLOURS.muted).text(label.toUpperCase(), x, y, { width: factWidth - 8, characterSpacing: 0.3 });
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(COLOURS.ink).text(value, x, y + 10, { width: factWidth - 8, lineBreak: false, ellipsis: true });
    });
    if (overallExplanation) doc.font('Helvetica').fontSize(9).fillColor(COLOURS.text).text(overallExplanation, MARGIN + 16, top + 66, { width: width - 32 });
    doc.y = top + cardHeight + 10;
    table(
      [
        { header: 'Key question', share: 0.18, cell: (row) => ({ text: CQC_REPORT_DOMAIN_LABELS[row.domain], bold: true }) },
        { header: 'Rating', share: 0.24, cell: (row) => ratingBadge(row.rating, row.status === 'INSUFFICIENT_EVIDENCE' ? 'Insufficient evidence' : 'Not assessed') },
        { header: 'Why', share: 0.58, cell: (row) => ({ text: row.explanation.join(' ') || '—', muted: !row.explanation.length }) },
      ],
      approved.domains,
      true,
    );
  } else {
    paragraph('No inspection has been approved yet. Once a mock inspection is approved, its ratings appear here.', { muted: true });
  }

  // ── register indication ─────────────────────────────────────────────────────
  heading('Indication from the compliance register', `Based on ${plural(indicative.mappedRequirements, 'requirement')} mapped to CQC key questions. This is separate from approved inspections and from the general compliance percentage.`, 280);
  table(
    [
      { header: 'Key question', share: 0.18, cell: (row) => ({ text: CQC_REPORT_DOMAIN_LABELS[row.domain], bold: true }) },
      { header: 'Rating', share: 0.24, cell: (row) => ratingBadge(row.rating) },
      { header: 'Compliant', share: 0.2, cell: (row) => ({ bar: row.applicable ? row.compliant / row.applicable : 0, colour: ratingColour(row.rating), label: `${row.compliant} of ${row.applicable}` }) },
      { header: 'Why', share: 0.38, cell: (row) => ({ text: row.reason }) },
    ],
    indicative.domains,
    true,
  );

  // ── inspections ─────────────────────────────────────────────────────────────
  const { assessments } = overview;
  heading('Inspections', 'Mock inspections across the homes in this report. One-off trials are left out.');
  tiles([
    { label: 'In total', value: String(assessments.total) },
    { label: 'Approved', value: String(assessments.byStatus.APPROVED), colour: COLOURS.good },
    { label: 'Waiting for review', value: String(assessments.byStatus.PENDING_REVIEW + assessments.byStatus.PENDING_APPROVAL), colour: COLOURS.warn },
    { label: 'In progress', value: String(assessments.byStatus.IN_PROGRESS + assessments.byStatus.RETURNED), colour: COLOURS.brand },
  ]);
  if (assessments.completionPercent !== null) {
    ensure(30);
    const top = doc.y + 4;
    doc.font('Helvetica').fontSize(9).fillColor(COLOURS.text).text(`${assessments.completionPercent}% of the items in unfinished inspections are answered`, MARGIN, top, { width });
    doc.roundedRect(MARGIN, doc.y + 4, width, 6, 3).fillColor(COLOURS.line).fill();
    if (assessments.completionPercent > 0) doc.roundedRect(MARGIN, doc.y + 4, Math.max(6, (width * assessments.completionPercent) / 100), 6, 3).fillColor(COLOURS.brand).fill();
    doc.y += 14;
  }

  // ── frameworks ──────────────────────────────────────────────────────────────
  const usedFrameworks = overview.frameworkPerformance.filter((row) => row.OUTSTANDING + row.GOOD + row.REQUIRES_IMPROVEMENT + row.INADEQUATE + row.notRated > 0);
  if (usedFrameworks.length) {
    heading('Ratings by framework', "How the items of each framework were rated in each home's latest approved inspection.");
    const count = (key: keyof Pick<FrameworkPerformanceRow, CqcRating | 'notRated'>, colour: string): CqcReportColumn<FrameworkPerformanceRow>['cell'] => (row) => (row[key] ? { badge: String(row[key]), colour } : { text: '0', muted: true });
    table<FrameworkPerformanceRow>(
      [
        { header: 'Framework', share: 0.27, cell: (row) => ({ text: row.frameworkName, bold: true }) },
        { header: 'Outstanding', share: 0.15, cell: count('OUTSTANDING', CQC_REPORT_RATING_COLOURS.OUTSTANDING) },
        { header: 'Good', share: 0.1, cell: count('GOOD', CQC_REPORT_RATING_COLOURS.GOOD) },
        { header: 'Requires improvement', share: 0.22, cell: count('REQUIRES_IMPROVEMENT', CQC_REPORT_RATING_COLOURS.REQUIRES_IMPROVEMENT) },
        { header: 'Inadequate', share: 0.14, cell: count('INADEQUATE', CQC_REPORT_RATING_COLOURS.INADEQUATE) },
        { header: 'Not rated', share: 0.12, cell: count('notRated', COLOURS.neutral) },
      ],
      usedFrameworks,
    );
  }

  // ── regulations ─────────────────────────────────────────────────────────────
  heading('Regulatory position', 'For each regulation, how the requirements written against it stand. A breach means at least one requirement is not compliant.');
  table<CqcOverviewRegulation>(
    [
      { header: 'Regulation', share: 0.13, cell: (row) => ({ text: row.reference.replace(/^Regulation\s*/i, ''), bold: true }) },
      { header: 'Title', share: 0.43, cell: (row) => ({ text: row.title }) },
      { header: 'Position', share: 0.2, cell: (row) => ({ badge: CQC_REPORT_POSITIONS[row.position].label, colour: CQC_REPORT_POSITIONS[row.position].colour }) },
      { header: 'Compliant', share: 0.24, cell: (row) => (row.requirements ? { bar: row.compliant / row.requirements, colour: CQC_REPORT_POSITIONS[row.position].colour, label: `${row.compliant} of ${row.requirements}` } : { text: 'No requirements yet', muted: true }) },
    ],
    sortRegulations(overview.regulatory),
  );

  // ── outstanding work ────────────────────────────────────────────────────────
  heading('Outstanding work', 'Improvement actions raised from inspections and breaches, and CQC evidence or reviews that have lapsed.');
  const { improvementActions, overdue } = overview;
  tiles([
    { label: 'Open actions', value: String(improvementActions.open), colour: countColour(improvementActions.open, COLOURS.warn) },
    { label: 'Overdue actions', value: String(improvementActions.overdue), colour: countColour(improvementActions.overdue, COLOURS.bad) },
    { label: 'High priority or above', value: String(improvementActions.serious), colour: countColour(improvementActions.serious, COLOURS.bad) },
    { label: 'Evidence past review', value: String(overdue.evidence), colour: countColour(overdue.evidence, COLOURS.warn) },
    { label: 'Overdue reviews', value: String(overdue.reviews), colour: countColour(overdue.reviews, COLOURS.warn) },
  ]);

  // ── page footers ────────────────────────────────────────────────────────────
  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index++) {
    doc.switchToPage(index);
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = doc.page.height - 34;
    doc.moveTo(MARGIN, y - 8).lineTo(MARGIN + width, y - 8).strokeColor(COLOURS.line).lineWidth(0.6).stroke();
    doc.font('Helvetica').fontSize(7.5).fillColor(COLOURS.muted);
    doc.text(`${model.organisationName}  ·  CQC report  ·  ${model.scopeName}`, MARGIN, y, { width: width - 80, lineBreak: false, ellipsis: true });
    doc.text(`Page ${index + 1} of ${range.count}`, MARGIN + width - 80, y, { width: 80, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }
  doc.end();
  return finished;
}

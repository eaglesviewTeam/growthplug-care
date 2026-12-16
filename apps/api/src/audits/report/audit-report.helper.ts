import PDFDocument from 'pdfkit';
import { describeAnswer, visibleQuestionIds, type AuditDetail, type AuditQuestionView } from '@growthplug-care/shared-types';
import { SIGNATURE_PREFIX } from '@growthplug-care/shared-types';
import type { AuditReportModel, AuditReportSectionScore } from './audit-report.types';
import { isScored } from '../helpers/audit-scoring.helper';

const PAGE_MARGIN = 50;
const COLOURS = { ink: '#0b1b4a', muted: '#55608a', brand: '#1a52e8', line: '#dde3f2', pass: '#1f7a4d', fail: '#b3261e', warn: '#a35f00', soft: '#f5f7fc' };
const SEVERITY_COLOURS: Record<string, string> = { LOW: COLOURS.pass, MEDIUM: '#2d5fa8', HIGH: COLOURS.warn, CRITICAL: COLOURS.fail };

const longDate = (value: string | Date | null) => (value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—');

/** Per-section earned and possible points, using the same scoring rules as the audit itself. */
export function sectionScores(detail: AuditDetail): AuditReportSectionScore[] {
  const questions = detail.sections.flatMap((section) => section.questions);
  const answers = new Map(detail.answers.map((answer) => [answer.questionId, answer]));
  const shown = visibleQuestionIds(questions, (id) => answers.get(id)?.value);
  return detail.sections.map((section) => {
    let earned = 0;
    let possible = 0;
    for (const question of section.questions) {
      if (!shown.has(question.id) || !isScored(question)) continue;
      const score = answers.get(question.id)?.score;
      if (score === null || score === undefined) continue;
      earned += score * question.weight;
      possible += question.weight;
    }
    return { title: section.title, earned, possible, percentage: possible ? Math.round((earned / possible) * 100) : null };
  });
}

/** Renders the signed-off audit as a PDF an inspector or board can be handed. */
export function renderAuditReport(model: AuditReportModel): Promise<Buffer> {
  const { detail } = model;
  const doc = new PDFDocument({ size: 'A4', margin: PAGE_MARGIN, bufferPages: true, info: { Title: `${detail.reference} audit report`, Author: model.organisationName } });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const width = doc.page.width - PAGE_MARGIN * 2;
  const ensure = (height: number) => {
    if (doc.y + height > doc.page.height - PAGE_MARGIN - 20) doc.addPage();
  };
  const heading = (text: string) => {
    ensure(50);
    doc.moveDown(0.8).font('Helvetica-Bold').fontSize(13).fillColor(COLOURS.brand).text(text, PAGE_MARGIN, doc.y, { width });
    doc.moveTo(PAGE_MARGIN, doc.y + 2).lineTo(PAGE_MARGIN + width, doc.y + 2).strokeColor(COLOURS.line).lineWidth(1).stroke();
    doc.moveDown(0.6).fillColor(COLOURS.ink);
  };
  const pair = (label: string, value: string, x: number, y: number, columnWidth: number) => {
    doc.font('Helvetica').fontSize(8).fillColor(COLOURS.muted).text(label.toUpperCase(), x, y, { width: columnWidth });
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COLOURS.ink).text(value, x, doc.y, { width: columnWidth });
  };

  // ── title block ───────────────────────────────────────────────────────────
  doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(model.organisationName.toUpperCase());
  doc.font('Helvetica-Bold').fontSize(20).fillColor(COLOURS.ink).text(detail.title);
  doc.font('Helvetica').fontSize(10).fillColor(COLOURS.muted).text(`${detail.reference}  ·  ${detail.careHomeName}`);
  doc.moveDown(0.8);

  const resultColour = detail.result === 'PASS' ? COLOURS.pass : COLOURS.fail;
  const top = doc.y;
  const facts: Array<[string, string]> = [
    ['Template', detail.templateName],
    ['Auditor', detail.auditorName],
    ['Audit date', longDate(detail.submittedAt ?? detail.scheduledDate)],
    ['Pass mark', `${detail.passMark}%`],
    ['Critical failures', String(detail.criticalFailures)],
    ['Status', detail.status.replace('_', ' ').toLowerCase()],
  ];
  const columnWidth = (width - 150) / 3;
  // A long template name wraps, so each row is as tall as its tallest value; nothing is drawn over anything else.
  doc.font('Helvetica-Bold').fontSize(10);
  const rowHeights = [0, 1].map((row) => 12 + Math.max(...facts.slice(row * 3, row * 3 + 3).map(([, value]) => doc.heightOfString(value, { width: columnWidth - 8 }))));
  const boxHeight = Math.max(78, 12 + rowHeights[0] + rowHeights[1] + 4);
  doc.roundedRect(PAGE_MARGIN, top, width, boxHeight, 8).fillColor(COLOURS.soft).fill();
  doc.font('Helvetica-Bold').fontSize(30).fillColor(resultColour).text(detail.score === null ? '—' : `${detail.score}%`, PAGE_MARGIN + 16, top + 14, { width: 110, lineBreak: false });
  doc.font('Helvetica-Bold').fontSize(11).fillColor(resultColour).text(detail.result ?? 'Not scored', PAGE_MARGIN + 16, top + 52, { width: 110, lineBreak: false });
  facts.forEach(([label, value], index) => pair(label, value, PAGE_MARGIN + 140 + (index % 3) * columnWidth, top + 12 + (index >= 3 ? rowHeights[0] + 4 : 0), columnWidth - 8));
  doc.x = PAGE_MARGIN;
  doc.y = top + boxHeight + 14;
  if (detail.criticalFailures) {
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COLOURS.fail).text(`This audit failed because ${detail.criticalFailures} critical question${detail.criticalFailures === 1 ? ' was' : 's were'} failed, whatever the percentage.`, PAGE_MARGIN, doc.y, { width });
  }
  if (detail.scope) doc.font('Helvetica').fontSize(10).fillColor(COLOURS.ink).text(`Scope: ${detail.scope}`, PAGE_MARGIN, doc.y + 4, { width });

  // ── scores by section ─────────────────────────────────────────────────────
  heading('Score by section');
  for (const section of model.sectionScores) {
    ensure(22);
    const y = doc.y;
    doc.font('Helvetica').fontSize(10).fillColor(COLOURS.ink).text(section.title, PAGE_MARGIN, y, { width: width - 190 });
    const barX = PAGE_MARGIN + width - 180;
    doc.roundedRect(barX, y + 2, 120, 8, 4).fillColor(COLOURS.line).fill();
    if (section.percentage !== null && section.percentage > 0) doc.roundedRect(barX, y + 2, Math.max(8, (120 * section.percentage) / 100), 8, 4).fillColor(section.percentage >= detail.passMark ? COLOURS.pass : COLOURS.fail).fill();
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COLOURS.ink).text(section.percentage === null ? 'n/a' : `${section.percentage}%`, barX + 128, y, { width: 50, align: 'right' });
    doc.y = Math.max(doc.y, y + 18);
  }

  // ── findings ──────────────────────────────────────────────────────────────
  heading(`Findings (${detail.findings.length})`);
  if (!detail.findings.length) doc.font('Helvetica').fontSize(10).fillColor(COLOURS.muted).text('No findings: every scored answer earned full marks.');
  for (const finding of detail.findings) {
    ensure(54);
    const y = doc.y;
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COLOURS.ink).text(`${finding.reference}  ${finding.title}`, PAGE_MARGIN, y, { width: width - 80 });
    // The title can wrap to several lines; continue below whichever of the two columns went lower.
    const titleBottom = doc.y;
    doc.font('Helvetica-Bold').fontSize(9).fillColor(SEVERITY_COLOURS[finding.severity] ?? COLOURS.ink).text(finding.severity, PAGE_MARGIN + width - 70, y, { width: 70, align: 'right' });
    doc.x = PAGE_MARGIN;
    doc.y = Math.max(titleBottom, doc.y) + 2;
    if (finding.description) doc.font('Helvetica').fontSize(9.5).fillColor(COLOURS.ink).text(finding.description, PAGE_MARGIN, doc.y, { width });
    const actions = finding.actions.map((action) => `${action.reference} (${action.status.replace('_', ' ').toLowerCase()})`).join(', ');
    doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(actions ? `Corrective action: ${actions}` : 'No corrective action raised yet', PAGE_MARGIN, doc.y, { width });
    doc.moveDown(0.6);
  }

  // ── answers ───────────────────────────────────────────────────────────────
  heading('Answers');
  const questions: AuditQuestionView[] = detail.sections.flatMap((section) => section.questions);
  const answers = new Map(detail.answers.map((answer) => [answer.questionId, answer]));
  const shown = visibleQuestionIds(questions, (id) => answers.get(id)?.value);
  let number = 0;
  for (const section of detail.sections) {
    const visible = section.questions.filter((question) => shown.has(question.id));
    if (!visible.length) continue;
    ensure(60);
    doc.font('Helvetica-Bold').fontSize(11).fillColor(COLOURS.ink).text(section.title, PAGE_MARGIN, doc.y);
    doc.moveDown(0.3);
    for (const question of visible) {
      number++;
      const answer = answers.get(question.id);
      ensure(56);
      const y = doc.y;
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(COLOURS.ink).text(`${number}. ${question.text}${question.isCritical ? '  [critical]' : ''}`, PAGE_MARGIN, y, { width: width - 70 });
      const questionBottom = doc.y;
      const points = answer?.score;
      if (points !== null && points !== undefined) {
        doc.font('Helvetica-Bold').fontSize(9).fillColor(points >= 1 ? COLOURS.pass : points > 0 ? COLOURS.warn : COLOURS.fail).text(`${Math.round(points * 100)}%`, PAGE_MARGIN + width - 60, y, { width: 60, align: 'right' });
      }
      doc.x = PAGE_MARGIN;
      doc.y = Math.max(questionBottom, doc.y) + 1;
      if (question.answerType === 'SIGNATURE' && answer?.value?.startsWith(SIGNATURE_PREFIX)) {
        ensure(70);
        try {
          doc.image(Buffer.from(answer.value.slice(SIGNATURE_PREFIX.length), 'base64'), PAGE_MARGIN, doc.y + 2, { fit: [160, 56] });
          doc.y += 62;
        } catch {
          doc.font('Helvetica').fontSize(9.5).text('Signed', PAGE_MARGIN, doc.y);
        }
      } else {
        doc.font('Helvetica').fontSize(9.5).fillColor(COLOURS.ink).text(describeAnswer(question.answerType, answer?.value), PAGE_MARGIN, doc.y, { width });
      }
      if (answer?.comment) doc.font('Helvetica-Oblique').fontSize(9).fillColor(COLOURS.muted).text(`Comment: ${answer.comment}`, PAGE_MARGIN, doc.y, { width });
      const files = (answer?.evidenceIds ?? []).map((id) => model.fileNames.get(id) ?? 'Attached file');
      if (files.length) doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(`Evidence: ${files.join(', ')}`, PAGE_MARGIN, doc.y, { width });
      const links = (answer?.evidenceUrls ?? []).map((link) => `${link.title} (${link.url})`);
      if (links.length) doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(`Links: ${links.join(', ')}`, PAGE_MARGIN, doc.y, { width });
      doc.moveDown(0.5);
    }
  }

  // ── sign-off ──────────────────────────────────────────────────────────────
  heading('Review and sign-off');
  doc.font('Helvetica').fontSize(10).fillColor(COLOURS.ink);
  doc.text(`Completed by ${detail.auditorName}${detail.submittedAt ? ` on ${longDate(detail.submittedAt)}` : ''}.`, PAGE_MARGIN, doc.y, { width });
  if (detail.approvedByName) doc.text(`Approved by ${detail.approvedByName} on ${longDate(detail.approvedAt)}.${detail.decisionComments ? ` “${detail.decisionComments}”` : ''}`, PAGE_MARGIN, doc.y, { width });
  else doc.fillColor(COLOURS.warn).text('This audit has not been approved yet. Scores and findings are provisional.', PAGE_MARGIN, doc.y, { width });

  // ── page footers ──────────────────────────────────────────────────────────
  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index++) {
    doc.switchToPage(index);
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(8).fillColor(COLOURS.muted).text(`${detail.reference}  ·  Generated ${longDate(model.generatedAt)}  ·  Page ${index + 1} of ${range.count}`, PAGE_MARGIN, doc.page.height - 36, { width, align: 'center', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }
  doc.end();
  return finished;
}

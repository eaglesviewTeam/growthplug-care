import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import PDFDocument from 'pdfkit';
import type { PrismaClient } from '../generated-client';

const COMPLIANCE_REVIEW_ENTITY = 'ComplianceReview';
const DAY = 86_400_000;

/** A small, real PDF so the demo evidence opens and downloads like an uploaded file. */
export function buildPdf(title: string, lines: string[]): Promise<Buffer> {
  return new Promise((resolvePdf, reject) => {
    const document = new PDFDocument({ size: 'A4', margin: 56, info: { Title: title } });
    const chunks: Buffer[] = [];
    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    document.on('end', () => resolvePdf(Buffer.concat(chunks)));
    document.on('error', reject);
    document.fontSize(18).text(title, { paragraphGap: 8 });
    document.fontSize(10).fillColor('#55608a').text('Sample evidence generated for the GrowthPlug Care demo. It is not a real record.', { paragraphGap: 14 });
    document.fillColor('#0b1b4a').fontSize(12);
    for (const line of lines) document.text(line, { paragraphGap: 6 });
    document.end();
  });
}

/** Writes a demo PDF to the upload folder the API reads from and returns where it went. */
export async function storeDemoPdf(organisationId: string, title: string, lines: string[]): Promise<{ key: string; size: number }> {
  const buffer = await buildPdf(title, lines);
  const key = `${organisationId}/${new Date().getUTCFullYear()}/${randomUUID()}`;
  const target = join(resolve(process.cwd(), process.env['UPLOAD_DIR'] ?? 'uploads'), key);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, buffer);
  return { key, size: buffer.length };
}

export const fileSafe = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/**
 * Attaches a sample PDF to most approved compliance reviews, written to the same upload folder the API reads from, so
 * evidence counts, lists and downloads all work. Reviews that already have evidence are left alone.
 */
export async function seedComplianceEvidence(prisma: PrismaClient, organisationId: string, verifierId: string): Promise<number> {
  const uploadRoot = resolve(process.cwd(), process.env['UPLOAD_DIR'] ?? 'uploads');
  const reviewRows = await prisma.complianceReview.findMany({ where: { organisationId, approvalStatus: 'APPROVED' }, orderBy: { createdAt: 'asc' } });
  const requirements = new Map((await prisma.complianceRequirement.findMany({ where: { organisationId }, select: { id: true, title: true, reference: true, evidenceRequired: true } })).map((row) => [row.id, row]));
  const homes = new Map((await prisma.careHome.findMany({ where: { organisationId }, select: { id: true, name: true } })).map((row) => [row.id, row.name]));
  const reviews = reviewRows.map((row) => ({ ...row, requirement: requirements.get(row.requirementId)!, careHome: { name: homes.get(row.careHomeId) ?? 'Care home' } }));
  const have = new Set((await prisma.evidence.findMany({ where: { organisationId, linkedEntityType: COMPLIANCE_REVIEW_ENTITY }, select: { linkedEntityId: true } })).map((row) => row.linkedEntityId));
  let created = 0;
  for (const [index, review] of reviews.entries()) {
    if (have.has(review.id)) continue;
    // Most reviews carry evidence; a few do not, as in real life. Every fifth one is still awaiting verification.
    if (index % 7 === 3) continue;
    const documents = review.requirement.evidenceRequired ? review.requirement.evidenceRequired.split(/ and |, /).slice(0, index % 4 === 0 ? 2 : 1) : ['Supporting record'];
    for (const documentTitle of documents) {
      const title = `${documentTitle.charAt(0).toUpperCase()}${documentTitle.slice(1)} – ${review.careHome.name}`;
      const buffer = await buildPdf(title, [
        `Requirement: ${review.requirement.title} (${review.requirement.reference})`,
        `Care home: ${review.careHome.name}`,
        `Review date: ${review.reviewDate.toISOString().slice(0, 10)}`,
        `Outcome recorded: ${review.newStatus.replace(/_/g, ' ').toLowerCase()}`,
        `Reviewer comments: ${review.comments ?? 'None.'}`,
      ]);
      const key = `${organisationId}/${new Date().getUTCFullYear()}/${randomUUID()}`;
      const target = join(uploadRoot, key);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, buffer);
      const verified = index % 5 !== 0;
      await prisma.evidence.create({
        data: {
          organisationId,
          careHomeId: review.careHomeId,
          title,
          category: 'Compliance evidence',
          fileName: `${fileSafe(documentTitle)}-${fileSafe(review.careHome.name)}.pdf`,
          mimeType: 'application/pdf',
          sizeBytes: buffer.length,
          storageKey: key,
          linkedEntityType: COMPLIANCE_REVIEW_ENTITY,
          linkedEntityId: review.id,
          uploadedById: review.reviewerId,
          evidenceDate: new Date(review.reviewDate.getTime() - DAY),
          verificationStatus: verified ? 'VERIFIED' : 'PENDING',
          verifiedById: verified ? verifierId : null,
          verifiedAt: verified ? new Date(review.reviewDate.getTime() + DAY) : null,
        },
      });
      created++;
    }
  }
  return created;
}

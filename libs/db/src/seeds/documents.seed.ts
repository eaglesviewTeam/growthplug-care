import { DEFAULT_DOCUMENT_CATEGORIES } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';
import { DEMO_POLICY_TEXTS } from './demo-policy-texts.constants';

/** The one-line demo texts are well under this; anything longer was written by a person. */
const SHORT_DEMO_TEXT_LENGTH = 400;
const DAY = 86_400_000;
const startOfToday = () => new Date(new Date().setUTCHours(0, 0, 0, 0));
const daysFromNow = (days: number) => new Date(startOfToday().getTime() + days * DAY);

type Status = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'PUBLISHED' | 'REVIEW_DUE' | 'SUPERSEDED';

interface DemoVersion {
  label: string;
  status: Status;
  text: string;
  reviewInDays?: number;
  expiresInDays?: number;
}

interface DemoDocument {
  title: string;
  kind: 'POLICY' | 'PROCEDURE' | 'CERTIFICATE' | 'FORM' | 'GUIDANCE';
  category: (typeof DEFAULT_DOCUMENT_CATEGORIES)[number];
  home?: string;
  owner: string;
  confidentiality?: 'GENERAL' | 'RESTRICTED' | 'CONFIDENTIAL';
  acknowledge?: boolean;
  /** Who has already acknowledged the live version; everyone else asked is still pending. */
  acknowledged?: string[];
  versions: DemoVersion[];
}

const DEMO_DOCUMENTS: DemoDocument[] = [
  {
    title: 'Infection prevention and control policy',
    kind: 'POLICY',
    category: 'Policies',
    owner: 'compliance',
    acknowledge: true,
    acknowledged: ['sarah', 'compliance', 'regional', 'oakfield', 'willow'],
    versions: [
      { label: '1.0', status: 'SUPERSEDED', text: 'Version 1.0. Wash your hands before and after every resident contact.' },
      { label: '2.0', status: 'PUBLISHED', reviewInDays: 150, text: 'Infection prevention and control policy, version 2.0.\n\nPurpose: to keep residents, visitors and staff safe from infection.\n\n1. Wash your hands before and after every contact with a resident.\n2. Use the right personal protective equipment for the task.\n3. Report any outbreak or suspected infection to the home manager straight away.' },
    ],
  },
  {
    title: 'Medication administration procedure',
    kind: 'PROCEDURE',
    category: 'Procedures',
    home: 'OAK',
    owner: 'oakfield',
    acknowledge: true,
    acknowledged: ['oakfield'],
    versions: [{ label: '1.0', status: 'PUBLISHED', reviewInDays: 90, text: 'Medication administration at Oakfield House.\n\nOnly trained staff give medication. Check the resident, the medicine, the dose and the time. Sign the record straight after.' }],
  },
  {
    title: 'Fire safety policy',
    kind: 'POLICY',
    category: 'Policies',
    owner: 'compliance',
    versions: [{ label: '3.1', status: 'REVIEW_DUE', reviewInDays: -12, text: 'Fire safety policy, version 3.1. Know your nearest exit and the assembly point. Test alarms weekly.' }],
  },
  {
    title: 'Safeguarding adults policy',
    kind: 'POLICY',
    category: 'Policies',
    owner: 'compliance',
    confidentiality: 'RESTRICTED',
    versions: [
      { label: '1.0', status: 'PUBLISHED', reviewInDays: 60, text: 'Safeguarding adults policy, version 1.0.' },
      { label: '1.1', status: 'SUBMITTED', text: 'Safeguarding adults policy, version 1.1: updated referral contacts.' },
    ],
  },
  {
    title: 'Business continuity plan',
    kind: 'GUIDANCE',
    category: 'Guidance',
    owner: 'sarah',
    confidentiality: 'CONFIDENTIAL',
    versions: [{ label: '1.0', status: 'DRAFT', text: 'Draft business continuity plan: power loss, staff shortage, loss of premises.' }],
  },
  {
    title: "Employers' liability insurance certificate",
    kind: 'CERTIFICATE',
    category: 'Certificates',
    owner: 'sarah',
    versions: [{ label: '2026', status: 'PUBLISHED', reviewInDays: 300, expiresInDays: 20, text: "Employers' liability insurance certificate for the group." }],
  },
];

/**
 * Demonstration policies at every stage, with some acknowledgements done and some waiting. Versions have
 * text but no stored file, so people read them in the browser. Returns how many documents were created,
 * so the caller can set the DOC reference sequence.
 */
export async function seedDocuments(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<number> {
  const { organisationId, year, homes, users } = context;
  await prisma.documentCategory.createMany({ data: DEFAULT_DOCUMENT_CATEGORIES.map((name, index) => ({ organisationId, name, sortOrder: index })), skipDuplicates: true });
  const categories = new Map((await prisma.documentCategory.findMany({ where: { organisationId } })).map((row) => [row.name, row.id]));
  const person = (key: string) => users.get(key) as string;
  let taskNumber = 0;

  for (const [index, plan] of DEMO_DOCUMENTS.entries()) {
    const careHomeId = plan.home ? (homes.get(plan.home) as string) : null;
    const document = await prisma.document.create({
      data: {
        organisationId,
        careHomeId,
        reference: `DOC-${year}-${String(index + 1).padStart(4, '0')}`,
        kind: plan.kind,
        categoryId: categories.get(plan.category) as string,
        title: plan.title,
        description: `Demonstration document: ${plan.title.toLowerCase()}.`,
        ownerId: person(plan.owner),
        confidentiality: plan.confidentiality ?? 'GENERAL',
        status: 'DRAFT',
        reviewFrequencyMonths: 12,
        requiresAcknowledgement: !!plan.acknowledge,
        audience: plan.acknowledge && !plan.home ? { allStaff: true } : {},
        acknowledgementDueDays: 14,
        createdBy: { id: person(plan.owner), name: 'Demo' },
      },
    });

    let liveId: string | null = null;
    let documentStatus: Status = 'DRAFT';
    for (const [versionIndex, version] of plan.versions.entries()) {
      const live = version.status === 'PUBLISHED' || version.status === 'REVIEW_DUE';
      const row = await prisma.documentVersion.create({
        data: {
          organisationId,
          documentId: document.id,
          versionNumber: versionIndex + 1,
          versionLabel: version.label,
          status: version.status,
          changeSummary: versionIndex === 0 ? 'First version' : 'Updated after the annual review',
          extractedText: DEMO_POLICY_TEXTS[plan.title]?.[version.label] ?? version.text,
          effectiveDate: daysFromNow(-60 + versionIndex * 20),
          reviewDate: version.reviewInDays === undefined ? null : daysFromNow(version.reviewInDays),
          expiryDate: version.expiresInDays === undefined ? null : daysFromNow(version.expiresInDays),
          submittedById: ['SUBMITTED', 'APPROVED', 'PUBLISHED', 'REVIEW_DUE', 'SUPERSEDED'].includes(version.status) ? person(plan.owner) : null,
          submittedAt: ['SUBMITTED', 'APPROVED', 'PUBLISHED', 'REVIEW_DUE', 'SUPERSEDED'].includes(version.status) ? daysFromNow(-70 + versionIndex * 20) : null,
          approvedById: ['APPROVED', 'PUBLISHED', 'REVIEW_DUE', 'SUPERSEDED'].includes(version.status) ? person('sarah') : null,
          approvedAt: ['APPROVED', 'PUBLISHED', 'REVIEW_DUE', 'SUPERSEDED'].includes(version.status) ? daysFromNow(-68 + versionIndex * 20) : null,
          publishedById: ['PUBLISHED', 'REVIEW_DUE', 'SUPERSEDED'].includes(version.status) ? person('sarah') : null,
          publishedAt: ['PUBLISHED', 'REVIEW_DUE', 'SUPERSEDED'].includes(version.status) ? daysFromNow(-65 + versionIndex * 20) : null,
          supersededAt: version.status === 'SUPERSEDED' ? daysFromNow(-45) : null,
          createdById: person(plan.owner),
        },
      });
      if (live) {
        liveId = row.id;
        documentStatus = version.status;
      } else if (!liveId) documentStatus = version.status;
    }
    await prisma.document.update({ where: { id: document.id }, data: { currentVersionId: liveId, status: documentStatus } });

    if (!plan.acknowledge || !liveId) continue;
    const askedKeys = plan.home ? ['oakfield', 'priya'] : ['sarah', 'compliance', 'regional', 'oakfield', 'willow', 'elm', 'auditor', 'priya'];
    for (const key of askedKeys) {
      const userId = users.get(key);
      if (!userId) continue;
      const done = plan.acknowledged?.includes(key) ?? false;
      const acknowledgement = await prisma.documentAcknowledgement.create({
        data: {
          organisationId,
          documentId: document.id,
          versionId: liveId,
          userId,
          careHomeId: careHomeId ?? (key === 'priya' || key === 'oakfield' ? (homes.get('OAK') ?? null) : null),
          status: done ? 'ACKNOWLEDGED' : 'PENDING',
          dueDate: daysFromNow(key === 'elm' ? -2 : 10),
          openedAt: done ? daysFromNow(-8) : null,
          acknowledgedAt: done ? daysFromNow(-8) : null,
        },
      });
      if (done) continue;
      taskNumber++;
      await prisma.task.create({
        data: {
          organisationId,
          careHomeId: acknowledgement.careHomeId,
          reference: `TASK-DOC-${year}-${String(taskNumber).padStart(4, '0')}`,
          type: 'DOCUMENT',
          title: `Read and acknowledge: ${plan.title}`,
          description: document.reference,
          assigneeId: userId,
          dueDate: acknowledgement.dueDate,
          sourceType: 'DocumentAcknowledgement',
          sourceId: acknowledgement.id,
        },
      });
    }
  }
  return DEMO_DOCUMENTS.length;
}

/**
 * Gives demonstration policies that were seeded earlier with a one-line text their full wording, so people can read
 * them and the policy quiz can be written. Only versions whose text is still shorter than the full wording change.
 */
export async function refreshDemoPolicyText(prisma: PrismaClient, organisationId: string): Promise<number> {
  let updated = 0;
  for (const [title, versions] of Object.entries(DEMO_POLICY_TEXTS)) {
    const document = await prisma.document.findFirst({ where: { organisationId, title, deletedAt: null }, select: { id: true } });
    if (!document) continue;
    for (const [label, text] of Object.entries(versions)) {
      const rows = await prisma.documentVersion.findMany({ where: { documentId: document.id, versionLabel: label }, select: { id: true, extractedText: true } });
      for (const row of rows) {
        // Wording someone has written or edited since is never replaced.
        if ((row.extractedText?.length ?? 0) >= SHORT_DEMO_TEXT_LENGTH) continue;
        await prisma.documentVersion.update({ where: { id: row.id }, data: { extractedText: text } });
        updated += 1;
      }
    }
  }
  return updated;
}

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Readable } from 'stream';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  homeScopeFor,
  type AcknowledgementHomeBreakdown,
  type AcknowledgementReport,
  type Audience,
  type MyAcknowledgementView,
  type OpenedAcknowledgement,
  type Paginated,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { DocumentFilesService } from './document-files.service';
import { DocumentsService } from './documents.service';
import {
  ACKNOWLEDGEMENT_ENTITY,
  DAY_MILLISECONDS,
  DOCUMENT_ACKNOWLEDGEMENT_LINK,
  DOCUMENT_ACKNOWLEDGEMENT_TITLE,
  OPEN_TEXT_LIMIT,
} from './constants/document.constants';
import { ListMyAcknowledgementsDto } from './dto/document.dto';
import { completionPercent, homeForRecipient, resolveRecipients } from './helpers/acknowledgement-audience.helper';
import { AiCompletionService } from '../ai/ai-completion.service';
import { QUIZ_MINIMUM_TEXT_LENGTH, TRANSCRIBABLE_MIME_TYPES, TRANSCRIBE_MAX_BYTES, TRANSCRIBE_SYSTEM_PROMPT } from './constants/policy-quiz.constants';
import { extractText, tidyText } from './helpers/text-extraction.helper';
import { canOpenAsRecipient } from './helpers/document-access.helper';
import type { AcknowledgementCandidate, AcknowledgementSubject } from './interfaces/document-row.interface';

/** Asking people to read a published policy, and keeping track of who has. */
@Injectable()
export class DocumentAcknowledgementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
    private readonly tasks: TasksService,
    private readonly files: DocumentFilesService,
    private readonly documents: DocumentsService,
    private readonly ai: AiCompletionService,
  ) {}

  // ── asking ────────────────────────────────────────────────────────────────
  /** Creates one acknowledgement, task and notification per person in the audience. Returns how many were asked. */
  async issue(actor: RequestUser | null, document: AcknowledgementSubject, versionId: string): Promise<number> {
    const organisationId = document.organisationId;
    const people = resolveRecipients({ careHomeId: document.careHomeId, audience: (document.audience ?? {}) as Audience }, await this.candidates(organisationId));
    if (!people.length) return 0;
    const dueDate = new Date(startOfUtcDay().getTime() + document.acknowledgementDueDays * DAY_MILLISECONDS);
    await this.prisma.documentAcknowledgement.createMany({
      data: people.map((person) => ({ organisationId, documentId: document.id, versionId, userId: person.userId, careHomeId: homeForRecipient(document, person), dueDate })),
      skipDuplicates: true,
    });
    const rows = await this.prisma.documentAcknowledgement.findMany({ where: { versionId, status: 'PENDING', userId: { in: people.map((person) => person.userId) } }, select: { id: true, userId: true, careHomeId: true } });
    for (const row of rows) {
      await this.tasks.createRecord(organisationId, { type: 'DOCUMENT', title: `Read and acknowledge: ${document.title}`.slice(0, 200), description: document.reference, careHomeId: row.careHomeId, assigneeId: row.userId, dueDate, sourceType: ACKNOWLEDGEMENT_ENTITY, sourceId: row.id }, actor ?? undefined);
    }
    await this.notifications.notify(organisationId, rows.map((row) => row.userId), { type: 'document.acknowledgement_requested', title: DOCUMENT_ACKNOWLEDGEMENT_TITLE, body: document.reference, link: DOCUMENT_ACKNOWLEDGEMENT_LINK });
    return rows.length;
  }

  /** An older version's open requests no longer apply once a newer one is published. */
  async supersedeOthers(documentId: string, keepVersionId: string): Promise<void> {
    const stale = await this.prisma.documentAcknowledgement.findMany({ where: { documentId, versionId: { not: keepVersionId }, status: 'PENDING' }, select: { id: true } });
    if (!stale.length) return;
    await this.prisma.documentAcknowledgement.updateMany({ where: { id: { in: stale.map((row) => row.id) } }, data: { status: 'SUPERSEDED' } });
    for (const row of stale) await this.tasks.completeForSource(ACKNOWLEDGEMENT_ENTITY, row.id, 'DOCUMENT');
  }

  // ── the signed-in person's own list ───────────────────────────────────────
  async mine(user: RequestUser, query: ListMyAcknowledgementsDto): Promise<Paginated<MyAcknowledgementView>> {
    const today = startOfUtcDay();
    const where = { organisationId: user.organisationId, userId: user.id, status: query.status === 'ACKNOWLEDGED' ? ('ACKNOWLEDGED' as const) : query.status === 'PENDING' ? ('PENDING' as const) : { in: ['PENDING', 'ACKNOWLEDGED'] as never[] } };
    const [rows, total] = await Promise.all([
      this.prisma.documentAcknowledgement.findMany({
        where,
        include: { version: { select: { versionLabel: true, evidenceId: true, fileName: true, document: { select: { id: true, reference: true, title: true, mustReadToEnd: true } } } } },
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.documentAcknowledgement.count({ where }),
    ]);
    // A policy with no readable text (a scan, say) cannot be scrolled to the end, so reading is never demanded of it.
    const withText = new Set((await this.prisma.documentVersion.findMany({ where: { id: { in: rows.map((row) => row.versionId) }, extractedText: { not: null } }, select: { id: true } })).map((version) => version.id));
    // A quiz is only asked, and so only required, when AI can write one and there is enough text to ask about.
    const withQuiz = new Set((await this.prisma.documentVersion.findMany({ where: { id: { in: rows.map((row) => row.versionId) }, extractedText: { not: null } }, select: { id: true, extractedText: true } })).filter((version) => this.quizAvailable(version.extractedText)).map((version) => version.id));
    const data: MyAcknowledgementView[] = rows.map((row) => ({
      id: row.id,
      documentId: row.version.document.id,
      reference: row.version.document.reference,
      title: row.version.document.title,
      versionLabel: row.version.versionLabel,
      status: row.status,
      dueDate: row.dueDate.toISOString(),
      isOverdue: row.status === 'PENDING' && row.dueDate.getTime() < today.getTime(),
      openedAt: row.openedAt?.toISOString() ?? null,
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
      hasFile: !!row.version.evidenceId,
      fileName: row.version.fileName,
      readToEnd: !!row.readToEndAt,
      readingRequired: row.version.document.mustReadToEnd && withText.has(row.versionId),
      hasReadableText: withText.has(row.versionId),
      quizPassedAt: row.quizPassedAt?.toISOString() ?? null,
      quizBestPercent: row.quizBestPercent,
      quizRequired: withQuiz.has(row.versionId),
    }));
    return Pagination.of(data, total, query) as unknown as Paginated<MyAcknowledgementView>;
  }

  /** Reading the policy is recorded, and what was shown is the text when there is no file to download. */
  async open(user: RequestUser, id: string): Promise<OpenedAcknowledgement> {
    const row = await this.requireOwn(user, id);
    const openedAt = await this.markOpened(user, row);
    // A file uploaded before its words could be read is read now, so the policy can be shown and scrolled.
    const extractedText = row.version.extractedText ?? await this.extractFromFile(user, row.versionId, row.version.evidenceId);
    // A file with no words to show cannot be scrolled to the end, so there is nothing to wait for and nothing is stored.
    // A policy with words must be scrolled to the end each time it is opened until it is acknowledged.
    const noWords = !extractedText && !!row.version.evidenceId;
    if (extractedText && row.status === 'PENDING' && row.readToEndAt) await this.prisma.documentAcknowledgement.update({ where: { id: row.id }, data: { readToEndAt: null } });
    return {
      hasFile: !!row.version.evidenceId,
      fileName: row.version.fileName,
      text: extractedText ? extractedText.slice(0, OPEN_TEXT_LIMIT) : null,
      openedAt: openedAt.toISOString(),
      readToEnd: noWords || (!!extractedText && row.status === 'ACKNOWLEDGED') || (!extractedText && !!row.readToEndAt),
      readingRequired: !!extractedText && (await this.mustReadToEnd(row.documentId)),
      quizRequired: this.quizAvailable(extractedText),
    };
  }

  async file(user: RequestUser, id: string): Promise<{ stream: Readable; fileName: string; mimeType: string }> {
    const row = await this.requireOwn(user, id);
    await this.markOpened(user, row);
    return this.files.open(user.organisationId, row.version.evidenceId);
  }

  async acknowledge(user: RequestUser, id: string): Promise<MyAcknowledgementView> {
    const row = await this.requireOwn(user, id);
    if (row.status === 'ACKNOWLEDGED') return this.viewOf(user, id);
    if (!row.openedAt) throw new BadRequestException('Please open and read the document first.');
    if (!row.readToEndAt && row.version.extractedText && (await this.mustReadToEnd(row.documentId))) throw new BadRequestException('Please read to the end of the policy before you acknowledge it.');
    if (this.quizAvailable(row.version.extractedText) && !row.quizPassedAt) throw new BadRequestException('Pass the quiz first. You need 90% or more, and you can try as many times as you need.');
    await this.prisma.documentAcknowledgement.update({ where: { id }, data: { status: 'ACKNOWLEDGED', acknowledgedAt: new Date() } });
    await this.tasks.completeForSource(ACKNOWLEDGEMENT_ENTITY, id, 'DOCUMENT');
    await this.auditLog.record(user, { action: 'document.acknowledged', entityType: 'Document', entityId: row.documentId, careHomeId: row.careHomeId, metadata: { versionId: row.versionId } });
    return this.viewOf(user, id);
  }

  // ── monitoring ────────────────────────────────────────────────────────────
  async report(user: RequestUser, documentId: string): Promise<AcknowledgementReport> {
    const document = await this.documents.requireReadable(user, documentId);
    const versionId = document.currentVersionId ?? document.versions[0]?.id ?? null;
    const version = document.versions.find((entry) => entry.id === versionId) ?? null;
    const scope = homeScopeFor(user.access, 'document:view');
    const rows = versionId
      ? await this.prisma.documentAcknowledgement.findMany({
          where: { organisationId: user.organisationId, versionId, status: { in: ['PENDING', 'ACKNOWLEDGED'] }, ...(scope.all ? {} : { OR: [{ careHomeId: { in: scope.homeIds } }, { careHomeId: null }] }) },
          include: { user: { select: { displayName: true, jobTitle: true } } },
          orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
          take: 1000,
        })
      : [];
    const homeNames = await this.homeNames(rows.map((row) => row.careHomeId));
    const today = startOfUtcDay();
    const people = rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      userName: row.user.displayName,
      jobTitle: row.user.jobTitle,
      careHomeId: row.careHomeId,
      careHomeName: row.careHomeId ? (homeNames.get(row.careHomeId) ?? null) : null,
      status: row.status,
      dueDate: row.dueDate.toISOString(),
      openedAt: row.openedAt?.toISOString() ?? null,
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
      isOverdue: row.status === 'PENDING' && row.dueDate.getTime() < today.getTime(),
    }));
    const acknowledged = people.filter((person) => person.status === 'ACKNOWLEDGED').length;
    const byHome = new Map<string, AcknowledgementHomeBreakdown>();
    for (const person of people) {
      const key = person.careHomeId ?? 'none';
      const entry = byHome.get(key) ?? { careHomeId: person.careHomeId, careHomeName: person.careHomeName ?? 'No home', total: 0, acknowledged: 0, percent: 0 };
      entry.total++;
      if (person.status === 'ACKNOWLEDGED') entry.acknowledged++;
      entry.percent = completionPercent(entry.acknowledged, entry.total) ?? 0;
      byHome.set(key, entry);
    }
    return {
      documentId,
      versionId,
      versionLabel: version?.versionLabel ?? null,
      total: people.length,
      acknowledged,
      outstanding: people.length - acknowledged,
      overdue: people.filter((person) => person.isOverdue).length,
      percent: completionPercent(acknowledged, people.length) ?? 100,
      byHome: [...byHome.values()].sort((left, right) => left.percent - right.percent),
      people,
    };
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** Reads the words out of a stored file and keeps them. Never fails: a file that cannot be read just has no text. */
  private async extractFromFile(user: RequestUser, versionId: string, evidenceId: string | null): Promise<string | null> {
    if (!evidenceId) return null;
    try {
      const file = await this.files.open(user.organisationId, evidenceId);
      const chunks: Buffer[] = [];
      for await (const chunk of file.stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const buffer = Buffer.concat(chunks);
      // A scan or photo has no text to pull out, so the AI reads it, as a person would.
      const text = await extractText(buffer, file.mimeType, file.fileName) ?? await this.transcribe(buffer, file.mimeType);
      if (text) await this.prisma.documentVersion.update({ where: { id: versionId }, data: { extractedText: text } });
      return text;
    } catch {
      return null;
    }
  }

  /** Has Gemini read the words off a scanned PDF or a photo of a page. Returns null when AI is off, the file is unsuitable or nothing is readable. */
  private async transcribe(buffer: Buffer, mimeType: string): Promise<string | null> {
    if (!this.ai.enabled || !TRANSCRIBABLE_MIME_TYPES.includes(mimeType) || buffer.length > TRANSCRIBE_MAX_BYTES) return null;
    const answer = await this.ai.text({
      label: 'policy-transcribe',
      model: 'default',
      instructions: TRANSCRIBE_SYSTEM_PROMPT,
      prompt: 'Write out all the text in the attached file, in reading order.',
      files: [{ data: buffer, mediaType: mimeType }],
      maxOutputTokens: 16_000,
    });
    const text = answer?.value.trim();
    return text && text !== 'NONE' ? tidyText(text) || null : null;
  }

  private quizAvailable(text: string | null): boolean {
    return this.ai.enabled && (text?.trim().length ?? 0) >= QUIZ_MINIMUM_TEXT_LENGTH;
  }

  private async mustReadToEnd(documentId: string): Promise<boolean> {
    return !!(await this.prisma.document.findUnique({ where: { id: documentId }, select: { mustReadToEnd: true } }))?.mustReadToEnd;
  }

  private async requireOwn(user: RequestUser, id: string) {
    const row = await this.prisma.documentAcknowledgement.findFirst({ where: { id, organisationId: user.organisationId }, include: { version: { select: { versionLabel: true, evidenceId: true, fileName: true, extractedText: true } } } });
    if (!row || !canOpenAsRecipient(row, user.id)) throw new NotFoundException('That document was not found in your list.');
    return row;
  }

  private async markOpened(user: RequestUser, row: { id: string; documentId: string; versionId: string; openedAt: Date | null }): Promise<Date> {
    const openedAt = row.openedAt ?? new Date();
    if (!row.openedAt) await this.prisma.documentAcknowledgement.update({ where: { id: row.id }, data: { openedAt } });
    await this.prisma.documentDownload.create({ data: { organisationId: user.organisationId, documentId: row.documentId, versionId: row.versionId, userId: user.id, userName: user.name } });
    return openedAt;
  }

  private async viewOf(user: RequestUser, id: string): Promise<MyAcknowledgementView> {
    const page = await this.mine(user, Object.assign(new ListMyAcknowledgementsDto(), { page: 1, limit: 100 }));
    const found = page.data.find((entry) => entry.id === id);
    if (!found) throw new NotFoundException('That document was not found in your list.');
    return found;
  }

  private async homeNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: unique } }, select: { id: true, name: true } });
    return new Map(homes.map((home) => [home.id, home.name]));
  }

  /** Every active person, with the facts an audience is matched on. People at organisation level belong to no single home. */
  async candidates(organisationId: string): Promise<AcknowledgementCandidate[]> {
    const now = new Date();
    const [users, homes] = await Promise.all([
      this.prisma.user.findMany({
        where: { organisationId, accountStatus: 'ACTIVE', employmentStatus: 'ACTIVE' },
        select: {
          id: true,
          jobTitle: true,
          departmentId: true,
          reportingManagerId: true,
          assignments: { where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, select: { scopeType: true, careHomeId: true, regionId: true, role: { select: { key: true } } } },
        },
      }),
      this.prisma.careHome.findMany({ where: { organisationId }, select: { id: true, regionId: true } }),
    ]);
    return users.map((entry) => {
      const careHomeIds = new Set<string>();
      for (const assignment of entry.assignments) {
        if (assignment.scopeType === 'CARE_HOME' && assignment.careHomeId) careHomeIds.add(assignment.careHomeId);
        if (assignment.scopeType === 'REGION') homes.filter((home) => home.regionId === assignment.regionId).forEach((home) => careHomeIds.add(home.id));
      }
      return { userId: entry.id, jobTitle: entry.jobTitle, departmentId: entry.departmentId, reportingManagerId: entry.reportingManagerId, roleKeys: [...new Set(entry.assignments.map((assignment) => assignment.role.key))], careHomeIds: [...careHomeIds] };
    });
  }
}

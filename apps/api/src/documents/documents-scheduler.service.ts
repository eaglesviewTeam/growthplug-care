import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { ACKNOWLEDGEMENT_ESCALATE_AFTER_DAYS, DAY_MILLISECONDS, DOCUMENT_ENTITY, LIVE_DOCUMENT_STATUSES } from './constants/document.constants';
import { sweepOutcome } from './helpers/document-lifecycle.helper';

export interface DocumentSweepResult {
  reviewsFlagged: number;
  expiriesFlagged: number;
  reminded: number;
  escalated: number;
}

/**
 * Daily sweep: flags documents whose review date has passed, flags expired ones, reminds people whose
 * acknowledgement is due, then escalates the ones left overdue. Each is sent once per state.
 */
@Injectable()
export class DocumentsSchedulerService {
  private readonly logger = new Logger(DocumentsSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly tasks: TasksService,
    private readonly activity: ActivityService,
  ) {}

  @Cron('45 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/document-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Document sweep: ${JSON.stringify(result)}`);
  }

  async sweep(now = new Date()): Promise<DocumentSweepResult> {
    const today = startOfUtcDay(now);
    const [reviewsFlagged, expiriesFlagged] = await this.flagDates(today);
    const reminded = await this.remind(today);
    const escalated = await this.escalate(today);
    return { reviewsFlagged, expiriesFlagged, reminded, escalated };
  }

  /** Published versions past their review date become Review due; live versions past expiry are announced once. */
  private async flagDates(today: Date): Promise<[number, number]> {
    const documents = await this.prisma.document.findMany({
      where: { status: { in: [...LIVE_DOCUMENT_STATUSES] as never[] }, currentVersionId: { not: null } },
      include: { versions: true },
    });
    let reviews = 0;
    let expiries = 0;
    for (const document of documents) {
      const version = document.versions.find((entry) => entry.id === document.currentVersionId);
      if (!version) continue;
      const outcome = sweepOutcome({ status: version.status, reviewDate: version.reviewDate, expiryDate: version.expiryDate }, today);
      const link = `/documents/detail/?id=${document.id}`;
      if (outcome.reviewDue) {
        await this.prisma.$transaction([
          this.prisma.documentVersion.update({ where: { id: version.id }, data: { status: 'REVIEW_DUE' } }),
          this.prisma.document.update({ where: { id: document.id }, data: { status: 'REVIEW_DUE' } }),
        ]);
        await this.notifications.notify(document.organisationId, [document.ownerId], { type: 'document.review_due', title: 'A document is due for review', body: document.reference, link });
        await this.tasks.createRecord(document.organisationId, { type: 'DOCUMENT', title: `Review document: ${document.title}`.slice(0, 200), description: document.reference, careHomeId: document.careHomeId, assigneeId: document.ownerId, dueDate: new Date(today.getTime() + 14 * DAY_MILLISECONDS), sourceType: DOCUMENT_ENTITY, sourceId: document.id });
        await this.activity.add(null, document.organisationId, DOCUMENT_ENTITY, document.id, 'Review date passed: marked as due for review', 'SYSTEM');
        reviews++;
      }
      if (outcome.expired) {
        const marker = `Expired on ${version.expiryDate?.toISOString().slice(0, 10)}`;
        if (await this.prisma.activityEntry.count({ where: { organisationId: document.organisationId, entityType: DOCUMENT_ENTITY, entityId: document.id, body: marker } })) continue;
        await this.notifications.notify(document.organisationId, [document.ownerId], { type: 'document.expired', title: 'A document has expired', body: document.reference, link });
        await this.activity.add(null, document.organisationId, DOCUMENT_ENTITY, document.id, marker, 'SYSTEM');
        expiries++;
      }
    }
    return [reviews, expiries];
  }

  /** Reminds people on the day their acknowledgement falls due, and after, until they act: once per person. */
  private async remind(today: Date): Promise<number> {
    const due = await this.prisma.documentAcknowledgement.findMany({
      where: { status: 'PENDING', dueDate: { lte: new Date(today.getTime() + DAY_MILLISECONDS - 1) }, lastReminderAt: null },
      include: { version: { select: { document: { select: { reference: true } } } } },
    });
    for (const row of due) {
      await this.notifications.notify(row.organisationId, [row.userId], { type: 'document.acknowledgement_due', title: 'A policy acknowledgement is due', body: row.version.document.reference, link: '/documents/acknowledgements/' });
    }
    if (due.length) await this.prisma.documentAcknowledgement.updateMany({ where: { id: { in: due.map((row) => row.id) } }, data: { lastReminderAt: new Date() } });
    return due.length;
  }

  /** Tells managers about acknowledgements left overdue. One notice per manager and document, naming no one. */
  private async escalate(today: Date): Promise<number> {
    const cutoff = new Date(today.getTime() - ACKNOWLEDGEMENT_ESCALATE_AFTER_DAYS * DAY_MILLISECONDS);
    const overdue = await this.prisma.documentAcknowledgement.findMany({
      where: { status: 'PENDING', dueDate: { lt: cutoff }, escalatedAt: null },
      include: { user: { select: { reportingManagerId: true } }, version: { select: { document: { select: { reference: true } } } } },
    });
    const homeIds = [...new Set(overdue.map((row) => row.careHomeId).filter((id): id is string => !!id))];
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: homeIds } }, select: { id: true, homeManagerId: true } });
    const managerOf = new Map(homes.map((home) => [home.id, home.homeManagerId]));
    const notices = new Map<string, { organisationId: string; managerId: string; documentId: string; reference: string }>();
    for (const row of overdue) {
      const managers = [row.user.reportingManagerId, row.careHomeId ? managerOf.get(row.careHomeId) : null].filter((id): id is string => !!id && id !== row.userId);
      for (const managerId of managers) notices.set(`${managerId}:${row.documentId}`, { organisationId: row.organisationId, managerId, documentId: row.documentId, reference: row.version.document.reference });
    }
    for (const notice of notices.values()) {
      await this.notifications.notify(notice.organisationId, [notice.managerId], { type: 'document.acknowledgement_overdue', title: 'Policy acknowledgements are overdue', body: notice.reference, link: `/documents/detail/?id=${notice.documentId}` });
    }
    if (overdue.length) await this.prisma.documentAcknowledgement.updateMany({ where: { id: { in: overdue.map((row) => row.id) } }, data: { escalatedAt: new Date() } });
    return notices.size;
  }
}


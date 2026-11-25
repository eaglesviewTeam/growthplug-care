import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ActivityView, Paginated, RequestUser, SafeguardingAccessAction, SafeguardingAccessEntryView } from '@growthplug-care/shared-types';
import { ActivityService } from '../activity/activity.service';
import { Pagination, PaginationOptionsDto } from '../common/dto/pagination.dto';
import { SAFEGUARDING_ENTITY } from './constants/safeguarding.constants';
import { visibleAuthorName } from './helpers/safeguarding-confidentiality.helper';

/** The record of who opened or changed a case, and the case's private conversation. */
@Injectable()
export class SafeguardingHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  /** `detail` is for a short factual note ("Status changed to Assessment"), never case content. */
  async record(user: Pick<RequestUser, 'id' | 'name' | 'organisationId'>, caseId: string, action: SafeguardingAccessAction, detail?: string): Promise<void> {
    await this.prisma.safeguardingAccessEntry.create({
      data: { organisationId: user.organisationId, caseId, userId: user.id, userName: user.name, action, detail: detail ?? null },
    });
  }

  async accessHistory(organisationId: string, caseId: string, query: PaginationOptionsDto): Promise<Paginated<SafeguardingAccessEntryView>> {
    const where = { organisationId, caseId };
    const [rows, total] = await Promise.all([
      this.prisma.safeguardingAccessEntry.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.safeguardingAccessEntry.count({ where }),
    ]);
    const data = rows.map((row) => ({ id: row.id, userName: row.userName, action: row.action, detail: row.detail, createdAt: row.createdAt.toISOString() }));
    return Pagination.of(data, total, query) as unknown as Paginated<SafeguardingAccessEntryView>;
  }

  /** The conversation, with a confidential reporter's name kept out of it. */
  async conversation(organisationId: string, caseId: string, reporter: { isConfidential: boolean; reporterId: string }, canSeeReporter: boolean): Promise<ActivityView[]> {
    const rows = await this.prisma.activityEntry.findMany({ where: { organisationId, entityType: SAFEGUARDING_ENTITY, entityId: caseId }, orderBy: { createdAt: 'desc' }, take: 200 });
    return rows.map((row) => ({ id: row.id, kind: row.kind, body: row.body, authorName: visibleAuthorName(row, reporter, canSeeReporter), createdAt: row.createdAt.toISOString() }));
  }

  addEntry(user: RequestUser, caseId: string, body: string, kind: 'COMMENT' | 'STATUS_CHANGE' | 'SYSTEM' = 'COMMENT') {
    return this.activity.add(user, user.organisationId, SAFEGUARDING_ENTITY, caseId, body, kind);
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { Paginated, RequestUser, ResidentAccessEntryView } from '@growthplug-care/shared-types';
import { Pagination, PaginationOptionsDto } from '../common/dto/pagination.dto';
import type { ResidentAccessAction } from './constants/resident.constants';

/** Who opened or changed a resident's record, kept apart from the general audit log. */
@Injectable()
export class ResidentHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  /** `detail` is a short factual note ("Status changed to Admitted"), never anything about the person's health. */
  async record(user: Pick<RequestUser, 'id' | 'name' | 'organisationId'>, residentId: string, action: ResidentAccessAction, detail?: string): Promise<void> {
    await this.prisma.residentAccessEntry.create({
      data: { organisationId: user.organisationId, residentId, userId: user.id, userName: user.name, action, detail: detail ?? null },
    });
  }

  async accessHistory(organisationId: string, residentId: string, query: PaginationOptionsDto): Promise<Paginated<ResidentAccessEntryView>> {
    const where = { organisationId, residentId };
    const [rows, total] = await Promise.all([
      this.prisma.residentAccessEntry.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.residentAccessEntry.count({ where }),
    ]);
    const data = rows.map((row) => ({ id: row.id, userName: row.userName, action: row.action, detail: row.detail, createdAt: row.createdAt.toISOString() }));
    return Pagination.of(data, total, query) as unknown as Paginated<ResidentAccessEntryView>;
  }
}

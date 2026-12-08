import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { PermissionKey, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CareScopeService } from './care-scope.service';
import { RESIDENT_REF_INCLUDE } from './helpers/care.mapper';

/** Finds residents the user may work with, and keeps the access log. Names of people the records refer to come from here too. */
@Injectable()
export class CareResidentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly scope: CareScopeService,
  ) {}

  /** A resident in a home where the user holds `key`. Anyone else gets 404 so a resident's existence is not revealed. */
  async require(user: RequestUser, residentId: string, key: PermissionKey, statuses?: readonly string[]) {
    const row = await this.prisma.resident.findFirst({
      where: { ...scopeToOrganisation(user.organisationId as string, { id: residentId }), ...this.access.homeFilter(user, key), ...(await this.scope.residents(user)), ...(statuses ? { status: { in: [...statuses] as never[] } } : {}) },
      include: RESIDENT_REF_INCLUDE,
    });
    if (!row) throw new NotFoundException('Resident not found.');
    return row;
  }

  /** `detail` is a short factual note such as "3 entries", never clinical content. */
  async log(user: Pick<RequestUser, 'id' | 'name' | 'organisationId'>, residentId: string, action: string, detail?: string): Promise<void> {
    await this.prisma.residentAccessEntry.create({
      data: { organisationId: user.organisationId as string, residentId, userId: user.id, userName: user.name, action, detail: detail ?? null },
    });
  }

  async userNames(ids: Array<string | null | undefined>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const rows = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(rows.map((row) => [row.id, row.displayName]));
  }

  /** People who lead clinically in the home, apart from the person who caused the notification. */
  async clinicalLeads(organisationId: string, careHomeId: string, excludeUserId?: string): Promise<string[]> {
    const ids = await this.access.usersWithPermission(organisationId, 'clinical:approve', careHomeId);
    return ids.filter((id) => id !== excludeUserId);
  }
}

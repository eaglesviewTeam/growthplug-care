import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { KITCHEN_CHECK_LABELS, TEMPERATURE_CHECK_TYPES, type KitchenCheckType, type KitchenCheckView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { dateRangeFilter, enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { DAY_MS, KITCHEN_CHECK_ENTITY } from './constants/catering.constants';
import { ListKitchenChecksDto, RecordKitchenCheckDto } from './dto/catering.dto';
import { toKitchenCheckView } from './helpers/catering.mapper';
import { evaluateKitchenCheck } from './helpers/kitchen-check.helper';
import { loadUserNames } from './helpers/user-names.helper';
import { KITCHEN_CHECK_TYPES } from '@growthplug-care/shared-types';

/** Temperature logs and daily kitchen checks, with pass or fail decided from the reading. */
@Injectable()
export class KitchenChecksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(user: RequestUser, query: ListKitchenChecksDto): Promise<Paginated<KitchenCheckView>> {
    const today = startOfUtcDay();
    const where = {
      ...scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'catering:view')),
      ...dateRangeFilter(query, 'recordedAt'),
      ...enumFilter(query.checkType, KITCHEN_CHECK_TYPES, 'checkType'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.passed ? { passed: query.passed === 'true' } : {}),
      ...(query.today === 'true' ? { recordedAt: { gte: today, lt: new Date(today.getTime() + DAY_MS) } } : {}),
      ...searchFilter(query.search, ['equipment', 'notes']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.kitchenCheck.findMany({ where, include: { careHome: { select: { name: true } } }, orderBy: [{ recordedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.kitchenCheck.count({ where }),
    ]);
    const names = await loadUserNames(this.prisma, rows.map((row) => row.recordedById));
    return Pagination.of(rows.map((row) => toKitchenCheckView(row, names)), total, query) as unknown as Paginated<KitchenCheckView>;
  }

  /** The reading decides pass or fail for temperature checks. A failure must say what was done about it. */
  async record(user: RequestUser, dto: RecordKitchenCheckDto): Promise<KitchenCheckView> {
    this.access.assertHome(user, 'catering:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true, homeManagerId: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const type = dto.checkType as KitchenCheckType;
    const recordedAt = dto.recordedAt ? new Date(dto.recordedAt) : new Date();
    if (recordedAt.getTime() > Date.now() + 5 * 60_000) throw new BadRequestException('A check cannot be recorded in the future.');
    const result = evaluateKitchenCheck(type, dto.valueNumber, dto.passed);
    if (result.valueRequired && dto.valueNumber === undefined) throw new BadRequestException('Enter the temperature you read.');
    const correctiveAction = dto.correctiveAction?.trim() || null;
    if (!result.passed && (correctiveAction?.length ?? 0) < 3) throw new BadRequestException(`${result.reason ?? `${KITCHEN_CHECK_LABELS[type]} did not pass`}. Say what you did about it.`);
    const row = await this.prisma.kitchenCheck.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        checkType: type as never,
        equipment: dto.equipment?.trim() || null,
        recordedAt,
        recordedById: user.id,
        valueNumber: result.valueRequired ? (dto.valueNumber ?? null) : (dto.valueNumber ?? null),
        passed: result.passed,
        notes: dto.notes?.trim() || null,
        correctiveAction: result.passed ? null : correctiveAction,
      },
      include: { careHome: { select: { name: true } } },
    });
    if (!result.passed && TEMPERATURE_CHECK_TYPES.includes(type)) await this.notifyFailure(user, home, type);
    await this.auditLog.record(user, { action: result.passed ? 'catering.kitchen_check.recorded' : 'catering.kitchen_check.failed', entityType: KITCHEN_CHECK_ENTITY, entityId: row.id, careHomeId: home.id, metadata: { checkType: type, passed: result.passed } });
    return toKitchenCheckView(row, new Map([[user.id, user.name]]));
  }

  private async notifyFailure(user: RequestUser, home: { id: string; homeManagerId: string | null }, type: KitchenCheckType) {
    const leads = await this.access.usersWithPermission(user.organisationId, 'catering:publish', home.id);
    await this.notifications.notify(user.organisationId, [...leads, ...(home.homeManagerId ? [home.homeManagerId] : [])].filter((id) => id !== user.id), {
      type: 'catering.check_failed',
      title: 'A kitchen temperature check failed',
      body: KITCHEN_CHECK_LABELS[type],
      link: '/catering/kitchen-checks/',
    });
  }
}

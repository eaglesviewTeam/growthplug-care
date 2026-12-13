import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@growthplug-care/db';
import type {
  OrganisationView,
  Paginated,
  PlatformAdminCreated,
  PlatformAdminView,
  PlatformAuditEntry,
  PlatformOrganisationDetail,
  PlatformPackageView,
  PlatformSummary,
  RequestUser,
} from '@growthplug-care/shared-types';
import { ORGANISATION_ADMINISTRATOR_KEY, ORGANISATION_STATUSES, PACKAGE_MODULES, SUBSCRIPTION_PACKAGES } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CredentialsService } from '../auth/credentials.service';
import { Pagination, PaginationOptionsDto } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { searchFilter } from '../common/helpers/organisation-scope.helper';
import { toOrganisationView } from '../organisations/helpers/organisation.mapper';
import { CreatePlatformAdminDto, UpdateOrganisationPackageDto } from './dto/platform.dto';

const PASSWORD_ROUNDS = 12;
const RECENT_ORGANISATIONS = 5;

@Injectable()
export class PlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credentials: CredentialsService,
    private readonly audit: AuditService,
  ) {}

  async summary(): Promise<PlatformSummary> {
    const live = { deletedAt: null };
    const [organisations, homes, users, residents, byStatus, byPackage, recent] = await Promise.all([
      this.prisma.organisation.count({ where: live }),
      this.prisma.careHome.count({ where: live }),
      this.prisma.user.count({ where: live }),
      this.prisma.resident.count({ where: live }),
      this.prisma.organisation.groupBy({ by: ['status'], where: live, _count: { _all: true } }),
      this.prisma.organisation.groupBy({ by: ['subscriptionPackage'], where: live, _count: { _all: true } }),
      this.prisma.organisation.findMany({ where: live, orderBy: { createdAt: 'desc' }, take: RECENT_ORGANISATIONS }),
    ]);
    return {
      organisations,
      homes,
      users,
      residents,
      organisationsByStatus: ORGANISATION_STATUSES.map((label) => ({ label, count: byStatus.find((row) => row.status === label)?._count._all ?? 0 })),
      organisationsByPackage: SUBSCRIPTION_PACKAGES.map((label) => ({ label, count: byPackage.find((row) => row.subscriptionPackage === label)?._count._all ?? 0 })),
      recentOrganisations: recent.map(toOrganisationView),
    };
  }

  async organisationDetail(id: string): Promise<PlatformOrganisationDetail> {
    const organisation = await this.prisma.organisation.findFirst({ where: { id } });
    if (!organisation) throw new NotFoundException('Organisation not found.');
    const live = { organisationId: id, deletedAt: null };
    const [homes, administrators, users, activeUsers, residents, residentsByHome, staffByHome] = await Promise.all([
      this.prisma.careHome.findMany({ where: live, orderBy: { name: 'asc' }, select: { id: true, name: true, operatingStatus: true } }),
      this.prisma.user.findMany({
        where: { ...live, assignments: { some: { role: { key: ORGANISATION_ADMINISTRATOR_KEY } } } },
        select: { id: true, displayName: true, email: true, accountStatus: true, lastLoginAt: true },
        orderBy: { displayName: 'asc' },
      }),
      this.prisma.user.count({ where: live }),
      this.prisma.user.count({ where: { ...live, accountStatus: 'ACTIVE' } }),
      this.prisma.resident.count({ where: live }),
      this.prisma.resident.groupBy({ by: ['careHomeId'], where: live, _count: { _all: true } }),
      this.prisma.userRoleAssignment.groupBy({ by: ['careHomeId'], where: { organisationId: id, careHomeId: { not: null } }, _count: { _all: true } }),
    ]);
    return {
      organisation: toOrganisationView(organisation),
      homes: homes.map((home) => ({
        id: home.id,
        name: home.name,
        operatingStatus: home.operatingStatus,
        residents: residentsByHome.find((row) => row.careHomeId === home.id)?._count._all ?? 0,
        staff: staffByHome.find((row) => row.careHomeId === home.id)?._count._all ?? 0,
      })),
      administrators: administrators.map((row) => ({ ...row, lastLoginAt: row.lastLoginAt?.toISOString() ?? null })),
      usage: { homes: homes.length, users, activeUsers, residents },
    };
  }

  async setPackage(admin: RequestUser, id: string, dto: UpdateOrganisationPackageDto): Promise<OrganisationView> {
    const existing = await this.prisma.organisation.findFirst({ where: { id } });
    if (!existing) throw new NotFoundException('Organisation not found.');
    const row = await this.prisma.organisation.update({
      where: { id },
      data: { subscriptionPackage: dto.subscriptionPackage, enabledModules: PACKAGE_MODULES[dto.subscriptionPackage] ?? [], updatedBy: CreatorHelper.resolve(admin) },
    });
    await this.audit.record(admin, {
      action: 'organisation.package.changed',
      entityType: 'Organisation',
      entityId: id,
      organisationId: id,
      metadata: { from: existing.subscriptionPackage, to: dto.subscriptionPackage },
    });
    return toOrganisationView(row);
  }

  async resendInvitation(admin: RequestUser, organisationId: string, userId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({ where: { id: userId, organisationId, deletedAt: null } });
    if (!user) throw new NotFoundException('That administrator was not found in this organisation.');
    if (user.accountStatus === 'ACTIVE') throw new BadRequestException('That administrator has already activated their account.');
    await this.credentials.issueInvitation(userId);
    await this.audit.record(admin, { action: 'organisation.invitation.resent', entityType: 'User', entityId: userId, organisationId });
  }

  async packages(): Promise<PlatformPackageView[]> {
    const counts = await this.prisma.organisation.groupBy({ by: ['subscriptionPackage'], where: { deletedAt: null }, _count: { _all: true } });
    return SUBSCRIPTION_PACKAGES.map((key) => ({
      key,
      modules: PACKAGE_MODULES[key] ?? [],
      organisations: counts.find((row) => row.subscriptionPackage === key)?._count._all ?? 0,
    }));
  }

  async auditLogs(query: PaginationOptionsDto): Promise<Paginated<PlatformAuditEntry>> {
    const where = { ...searchFilter(query.search, ['action', 'actorName', 'entityType']) };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.auditLog.count({ where }),
    ]);
    const ids = [...new Set(rows.map((row) => row.organisationId).filter((value): value is string => !!value))];
    const names = new Map(
      (await this.prisma.organisation.findMany({ where: { id: { in: ids } }, select: { id: true, legalName: true, tradingName: true } })).map((row) => [row.id, row.tradingName ?? row.legalName]),
    );
    const items: PlatformAuditEntry[] = rows.map((row) => ({
      id: row.id,
      organisationId: row.organisationId,
      organisationName: row.organisationId ? (names.get(row.organisationId) ?? null) : null,
      actorName: row.actorName,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      createdAt: row.createdAt.toISOString(),
    }));
    return Pagination.of(items, total, query) as unknown as Paginated<PlatformAuditEntry>;
  }

  async admins(query: PaginationOptionsDto): Promise<Paginated<PlatformAdminView>> {
    const where = { deletedAt: null, ...searchFilter(query.search, ['name', 'email']) };
    const [rows, total] = await Promise.all([
      this.prisma.platformAdmin.findMany({ where, orderBy: { createdAt: 'asc' }, skip: query.skip, take: query.limit }),
      this.prisma.platformAdmin.count({ where }),
    ]);
    return Pagination.of(rows.map(toAdminView), total, query) as unknown as Paginated<PlatformAdminView>;
  }

  async createAdmin(actor: RequestUser, dto: CreatePlatformAdminDto): Promise<PlatformAdminCreated> {
    const email = dto.email.trim().toLowerCase();
    if (await this.prisma.platformAdmin.findFirst({ where: { email } })) throw new ConflictException('A platform administrator with that email already exists.');
    const temporaryPassword = generatePassword();
    const row = await this.prisma.platformAdmin.create({
      data: { name: dto.name.trim(), email, passwordHash: await bcrypt.hash(temporaryPassword, PASSWORD_ROUNDS) },
    });
    await this.audit.record(actor, { action: 'platformAdmin.created', entityType: 'PlatformAdmin', entityId: row.id, organisationId: null });
    return { admin: toAdminView(row), temporaryPassword };
  }

  async setAdminActive(actor: RequestUser, id: string, isActive: boolean): Promise<PlatformAdminView> {
    if (id === actor.id && !isActive) throw new BadRequestException('You cannot deactivate your own account.');
    await this.requireAdmin(id);
    const row = await this.prisma.platformAdmin.update({ where: { id }, data: { isActive } });
    await this.audit.record(actor, { action: isActive ? 'platformAdmin.activated' : 'platformAdmin.deactivated', entityType: 'PlatformAdmin', entityId: id, organisationId: null });
    return toAdminView(row);
  }

  async resetAdminPassword(actor: RequestUser, id: string): Promise<PlatformAdminCreated> {
    await this.requireAdmin(id);
    const temporaryPassword = generatePassword();
    const row = await this.prisma.platformAdmin.update({ where: { id }, data: { passwordHash: await bcrypt.hash(temporaryPassword, PASSWORD_ROUNDS) } });
    await this.audit.record(actor, { action: 'platformAdmin.password.reset', entityType: 'PlatformAdmin', entityId: id, organisationId: null });
    return { admin: toAdminView(row), temporaryPassword };
  }

  private async requireAdmin(id: string) {
    const row = await this.prisma.platformAdmin.findFirst({ where: { id, deletedAt: null } });
    if (!row) throw new NotFoundException('Platform administrator not found.');
    return row;
  }
}

function toAdminView(row: { id: string; name: string; email: string; isActive: boolean; lastLoginAt: Date | null; createdAt: Date }): PlatformAdminView {
  return { id: row.id, name: row.name, email: row.email, isActive: row.isActive, lastLoginAt: row.lastLoginAt?.toISOString() ?? null, createdAt: row.createdAt.toISOString() };
}

/** Readable but unguessable: three random groups plus a digit and a symbol. */
function generatePassword(): string {
  const body = randomBytes(12).toString('base64url').replace(/[-_]/g, 'x');
  return `${body.slice(0, 5)}-${body.slice(5, 10)}-${body.slice(10, 16)}7!`;
}

import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { ACCOUNT_STATUSES, hasPermission, type Paginated, type PermissionKey, type RequestUser, type UserView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ORGANISATION_ADMINISTRATOR_KEY } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CredentialsService } from '../auth/credentials.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { RolesService } from '../roles/roles.service';
import { AssignmentDto, InviteUserDto, ListUsersDto, UpdateUserDto } from './dto/user.dto';
import { toUserView, USER_INCLUDE } from './helpers/user.mapper';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly roles: RolesService,
    private readonly credentials: CredentialsService,
  ) {}

  async list(user: RequestUser, query: ListUsersDto): Promise<Paginated<UserView>> {
    const where: Record<string, unknown> = {
      ...scopeToOrganisation(user.organisationId),
      ...(await this.visibilityFilter(user)),
      ...enumFilter(query.status, ACCOUNT_STATUSES, 'accountStatus'),
      ...searchFilter(query.search, ['displayName', 'email', 'jobTitle', 'employeeId']),
      ...(query.careHomeId || query.roleId
        ? { assignments: { some: { deletedAt: null, ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}), ...(query.roleId ? { roleId: query.roleId } : {}) } } }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({ where, include: USER_INCLUDE, orderBy: { displayName: 'asc' }, skip: query.skip, take: query.limit }),
      this.prisma.user.count({ where }),
    ]);
    const regionNames = await this.regionNames(user.organisationId);
    return Pagination.of(rows.map((row) => toUserView(row, regionNames)), total, query) as unknown as Paginated<UserView>;
  }

  async get(user: RequestUser, id: string): Promise<UserView> {
    const row = await this.requireVisible(user, id);
    return toUserView(row, await this.regionNames(user.organisationId));
  }

  async invite(actor: RequestUser, dto: InviteUserDto): Promise<UserView> {
    const email = dto.email.trim().toLowerCase();
    if (await this.prisma.user.findFirst({ where: { email } })) throw new ConflictException('That email address already has an account.');
    if (!dto.assignments.length) throw new BadRequestException('Give the person at least one role and location.');
    await this.validateReferences(actor.organisationId, dto.departmentId, dto.reportingManagerId);
    for (const assignment of dto.assignments) await this.authoriseAssignment(actor, assignment);

    const { assignments, ...details } = dto;
    const created = await this.prisma.user.create({
      data: {
        ...details,
        email,
        organisationId: actor.organisationId,
        displayName: displayNameOf(dto.firstName, dto.lastName),
        createdBy: CreatorHelper.resolve(actor),
        assignments: {
          create: assignments.map((assignment) => ({
            organisationId: actor.organisationId,
            roleId: assignment.roleId,
            scopeType: assignment.scopeType,
            regionId: assignment.scopeType === 'REGION' ? assignment.regionId : null,
            careHomeId: assignment.scopeType === 'CARE_HOME' ? assignment.careHomeId : null,
            readOnly: assignment.readOnly ?? false,
            expiresAt: assignment.expiresAt ? new Date(assignment.expiresAt) : null,
            delegatedById: assignment.expiresAt ? actor.id : null,
          })),
        },
      },
    });
    await this.credentials.issueInvitation(created.id);
    await this.audit.record(actor, { action: 'user.invited', entityType: 'User', entityId: created.id });
    return this.get(actor, created.id);
  }

  async update(actor: RequestUser, id: string, dto: UpdateUserDto): Promise<UserView> {
    const existing = await this.requireVisible(actor, id);
    await this.validateReferences(actor.organisationId, dto.departmentId ?? undefined, dto.reportingManagerId ?? undefined);
    const firstName = dto.firstName ?? existing.firstName;
    const lastName = dto.lastName ?? existing.lastName;
    await this.prisma.user.update({
      where: { id },
      data: { ...dto, displayName: displayNameOf(firstName, lastName), updatedBy: CreatorHelper.resolve(actor) },
    });
    await this.audit.record(actor, { action: 'user.updated', entityType: 'User', entityId: id });
    return this.get(actor, id);
  }

  async setActive(actor: RequestUser, id: string, active: boolean): Promise<UserView> {
    await this.requireVisible(actor, id);
    if (!active) {
      if (id === actor.id) throw new BadRequestException('You cannot deactivate your own account.');
      await this.assertNotLastAdministrator(actor.organisationId, id);
    }
    const target = await this.prisma.user.findFirstOrThrow({ where: { id } });
    if (active && target.accountStatus === 'ACTIVE') return this.get(actor, id);
    await this.prisma.user.update({
      where: { id },
      data: { accountStatus: active ? (target.passwordHash ? 'ACTIVE' : 'INVITED') : 'DEACTIVATED', updatedBy: CreatorHelper.resolve(actor) },
    });
    if (!active) await this.prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.record(actor, { action: active ? 'user.reactivated' : 'user.deactivated', entityType: 'User', entityId: id });
    return this.get(actor, id);
  }

  async resendInvitation(actor: RequestUser, id: string): Promise<void> {
    const target = await this.requireVisible(actor, id);
    if (target.accountStatus !== 'INVITED') throw new BadRequestException('This person has already activated their account.');
    await this.credentials.issueInvitation(id);
    await this.audit.record(actor, { action: 'user.invitation.resent', entityType: 'User', entityId: id });
  }

  async addAssignment(actor: RequestUser, userId: string, dto: AssignmentDto): Promise<UserView> {
    await this.requireVisible(actor, userId);
    await this.authoriseAssignment(actor, dto);
    const existing = await this.prisma.userRoleAssignment.findFirst({
      where: {
        userId,
        organisationId: actor.organisationId,
        deletedAt: null,
        roleId: dto.roleId,
        scopeType: dto.scopeType,
        regionId: dto.scopeType === 'REGION' ? dto.regionId : null,
        careHomeId: dto.scopeType === 'CARE_HOME' ? dto.careHomeId : null,
      },
      select: { id: true },
    });
    if (existing) throw new ConflictException('This person already has that access.');
    await this.prisma.userRoleAssignment.create({
      data: {
        organisationId: actor.organisationId,
        userId,
        roleId: dto.roleId,
        scopeType: dto.scopeType,
        regionId: dto.scopeType === 'REGION' ? dto.regionId : null,
        careHomeId: dto.scopeType === 'CARE_HOME' ? dto.careHomeId : null,
        readOnly: dto.readOnly ?? false,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        delegatedById: dto.expiresAt ? actor.id : null,
      },
    });
    await this.audit.record(actor, { action: 'user.role.assigned', entityType: 'User', entityId: userId, careHomeId: dto.careHomeId });
    return this.get(actor, userId);
  }

  async removeAssignment(actor: RequestUser, userId: string, assignmentId: string): Promise<UserView> {
    await this.requireVisible(actor, userId);
    const assignment = await this.prisma.userRoleAssignment.findFirst({
      where: { id: assignmentId, userId, organisationId: actor.organisationId },
      include: { role: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found.');
    await this.authoriseAssignment(actor, { roleId: assignment.roleId, scopeType: assignment.scopeType, regionId: assignment.regionId ?? undefined, careHomeId: assignment.careHomeId ?? undefined });
    if (assignment.scopeType === 'ORGANISATION' && assignment.role.key === ORGANISATION_ADMINISTRATOR_KEY) {
      await this.assertNotLastAdministrator(actor.organisationId, userId);
    }
    await this.prisma.userRoleAssignment.delete({ where: { id: assignmentId } });
    await this.audit.record(actor, { action: 'user.role.removed', entityType: 'User', entityId: userId, careHomeId: assignment.careHomeId });
    return this.get(actor, userId);
  }

  /** The actor must manage the scope and may only grant permissions they hold there. */
  private async authoriseAssignment(actor: RequestUser, dto: AssignmentDto): Promise<void> {
    const role = await this.prisma.role.findFirst({ where: scopeToOrganisation(actor.organisationId, { id: dto.roleId }) });
    if (!role) throw new BadRequestException('That role does not exist.');
    const assign: PermissionKey = 'user:assign';

    if (dto.scopeType === 'CARE_HOME') {
      if (!dto.careHomeId) throw new BadRequestException('Choose a care home.');
      if (!(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(actor.organisationId, { id: dto.careHomeId }) }))) {
        throw new BadRequestException('That care home does not exist.');
      }
      if (!hasPermission(actor.access, assign, dto.careHomeId)) throw new ForbiddenException('You cannot assign people to that care home.');
      this.roles.assertCanGrant(actor, role.permissions as PermissionKey[], dto.careHomeId);
      return;
    }
    if (!actor.access.organisation.includes(assign)) {
      throw new ForbiddenException('Only organisation-wide administrators can assign region or organisation access.');
    }
    if (dto.scopeType === 'REGION') {
      if (!dto.regionId || !(await this.prisma.region.findFirst({ where: scopeToOrganisation(actor.organisationId, { id: dto.regionId }) }))) {
        throw new BadRequestException('Choose a valid region.');
      }
    }
    this.roles.assertCanGrant(actor, role.permissions as PermissionKey[], null);
  }

  private async visibilityFilter(user: RequestUser) {
    const scope = this.access.scope(user, 'user:view');
    if (scope.all) return {};
    const regionIds = (await this.prisma.careHome.findMany({ where: { id: { in: scope.homeIds } }, select: { regionId: true } }))
      .map((home) => home.regionId)
      .filter(Boolean);
    return {
      OR: [
        { id: user.id },
        { assignments: { some: { deletedAt: null, OR: [{ careHomeId: { in: scope.homeIds } }, { regionId: { in: regionIds } }] } } },
      ],
    };
  }

  private async requireVisible(user: RequestUser, id: string) {
    const row = await this.prisma.user.findFirst({
      where: { ...scopeToOrganisation(user.organisationId, { id }), ...(await this.visibilityFilter(user)) },
      include: USER_INCLUDE,
    });
    if (!row) throw new NotFoundException('User not found.');
    return row;
  }

  private async validateReferences(organisationId: string, departmentId?: string, reportingManagerId?: string) {
    await assertUsersBelongToOrganisation(this.prisma, organisationId, [reportingManagerId]);
    if (departmentId && !(await this.prisma.department.findFirst({ where: scopeToOrganisation(organisationId, { id: departmentId }) }))) {
      throw new BadRequestException('That department does not exist.');
    }
  }

  private async assertNotLastAdministrator(organisationId: string, excludingUserId: string) {
    const remaining = await this.prisma.userRoleAssignment.count({
      where: {
        organisationId,
        scopeType: 'ORGANISATION',
        userId: { not: excludingUserId },
        role: { key: ORGANISATION_ADMINISTRATOR_KEY },
        user: { accountStatus: { not: 'DEACTIVATED' }, deletedAt: null },
      },
    });
    if (!remaining) throw new BadRequestException('The organisation must keep at least one active Organisation Administrator.');
  }

  private async regionNames(organisationId: string): Promise<Map<string, string>> {
    const regions = await this.prisma.region.findMany({ where: scopeToOrganisation(organisationId), select: { id: true, name: true } });
    return new Map(regions.map((region) => [region.id, region.name]));
  }
}

function displayNameOf(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.replace(/\s+/g, ' ').trim();
}

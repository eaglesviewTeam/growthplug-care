import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { PERMISSION_ACTIONS, RESOURCE_ACTIONS, RESOURCE_LABELS, type PermissionKey, type RequestUser, type RoleView } from '@growthplug-care/shared-types';
import { ALL_PERMISSION_KEYS, ORGANISATION_ADMINISTRATOR_KEY } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';

@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(organisationId: string): Promise<RoleView[]> {
    const rows = await this.prisma.role.findMany({
      where: scopeToOrganisation(organisationId),
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { assignments: true } } },
    });
    return rows.map((row) => toView(row, row._count.assignments));
  }

  catalogue() {
    return {
      actions: PERMISSION_ACTIONS,
      resources: Object.entries(RESOURCE_ACTIONS).map(([resource, actions]) => ({
        resource,
        label: RESOURCE_LABELS[resource as keyof typeof RESOURCE_LABELS],
        actions,
      })),
    };
  }

  async create(user: RequestUser, dto: CreateRoleDto): Promise<RoleView> {
    const key = this.keyFor(dto.name);
    if (await this.prisma.role.findFirst({ where: scopeToOrganisation(user.organisationId, { key }) })) {
      throw new ConflictException('A role with this name already exists.');
    }
    const row = await this.prisma.role.create({
      data: { organisationId: user.organisationId, key, name: dto.name, description: dto.description, permissions: dto.permissions, createdBy: CreatorHelper.resolve(user) },
    });
    await this.audit.record(user, { action: 'role.created', entityType: 'Role', entityId: row.id });
    return toView(row, 0);
  }

  async update(user: RequestUser, id: string, dto: UpdateRoleDto): Promise<RoleView> {
    const role = await this.require(user.organisationId, id);
    if (role.key === ORGANISATION_ADMINISTRATOR_KEY && dto.permissions) {
      throw new ForbiddenException('The Organisation Administrator role always keeps every permission.');
    }
    const row = await this.prisma.role.update({
      where: { id },
      data: { name: dto.name, description: dto.description, permissions: dto.permissions, updatedBy: CreatorHelper.resolve(user) },
    });
    await this.audit.record(user, { action: 'role.updated', entityType: 'Role', entityId: id, metadata: dto.permissions ? { permissionCount: dto.permissions.length } : undefined });
    return toView(row);
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const role = await this.require(user.organisationId, id);
    if (role.isSystem) throw new ForbiddenException('Built-in roles cannot be deleted.');
    if (await this.prisma.userRoleAssignment.count({ where: { roleId: id } })) {
      throw new BadRequestException('This role is still assigned to users. Reassign them first.');
    }
    await this.prisma.role.delete({ where: { id }, data: { deletedBy: CreatorHelper.resolve(user) } } as never);
    await this.audit.record(user, { action: 'role.deleted', entityType: 'Role', entityId: id });
  }

  /** A user may only hand out permissions they hold themselves in that scope. */
  assertCanGrant(actor: RequestUser, permissions: PermissionKey[], careHomeId: string | null): void {
    const held = new Set<PermissionKey>([...actor.access.organisation, ...(careHomeId ? (actor.access.homes[careHomeId] ?? []) : [])]);
    if (permissions.some((key) => !held.has(key))) {
      throw new ForbiddenException('You cannot grant a role with permissions you do not hold yourself.');
    }
  }

  private async require(organisationId: string, id: string) {
    const row = await this.prisma.role.findFirst({ where: scopeToOrganisation(organisationId, { id }) });
    if (!row) throw new NotFoundException('Role not found.');
    return row;
  }

  private keyFor(name: string): string {
    return `custom_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
  }
}

function toView(row: any, userCount?: number): RoleView {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    description: row.description,
    isSystem: row.isSystem,
    permissions: (row.permissions as PermissionKey[]).filter((key) => ALL_PERMISSION_KEYS.includes(key)),
    userCount,
  };
}

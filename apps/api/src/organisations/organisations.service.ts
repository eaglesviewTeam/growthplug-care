import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { OrganisationView, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { ORGANISATION_ADMINISTRATOR_KEY, SYSTEM_ROLES } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CredentialsService } from '../auth/credentials.service';
import { DEFAULT_COMPLIANCE_CATEGORIES } from '../compliance/constants/compliance-defaults.constant';
import { Pagination, PaginationOptionsDto } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { searchFilter } from '../common/helpers/organisation-scope.helper';
import { DEFAULT_DEPARTMENTS } from './constants/organisation-defaults.constant';
import {
  CreateOrganisationDto,
  UpdateOrganisationDto,
  UpdateOrganisationModulesDto,
  UpdateOrganisationStatusDto,
} from './dto/organisation.dto';
import { toOrganisationView } from './helpers/organisation.mapper';

@Injectable()
export class OrganisationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credentials: CredentialsService,
    private readonly audit: AuditService,
  ) {}

  /** Platform operation: an organisation, its roles, defaults and a first administrator invitation. */
  async create(admin: RequestUser, dto: CreateOrganisationDto): Promise<OrganisationView> {
    const email = dto.administrator.email.trim().toLowerCase();
    if (await this.prisma.user.findFirst({ where: { email } })) {
      throw new ConflictException('That email address already has an account.');
    }
    const creator = CreatorHelper.resolve(admin);

    const { organisation, administratorId } = await this.prisma.$transaction(async (tx) => {
      const organisation = await tx.organisation.create({
        data: {
          legalName: dto.legalName,
          tradingName: dto.tradingName,
          registrationNumber: dto.registrationNumber,
          providerRegistration: dto.providerRegistration,
          registeredAddress: dto.registeredAddress,
          contactEmail: dto.contactEmail,
          contactPhone: dto.contactPhone,
          website: dto.website,
          timezone: dto.timezone ?? 'Europe/London',
          defaultLanguage: dto.defaultLanguage ?? 'en-GB',
          subscriptionPackage: dto.subscriptionPackage ?? 'GOVERNANCE_COMPLIANCE',
          createdBy: creator,
        },
      });
      const roles = [];
      for (const definition of SYSTEM_ROLES) {
        roles.push(
          await tx.role.create({
            data: {
              organisationId: organisation.id,
              key: definition.key,
              name: definition.name,
              description: definition.description,
              isSystem: true,
              permissions: definition.permissions,
              createdBy: creator,
            },
          }),
        );
      }
      await tx.department.createMany({
        data: DEFAULT_DEPARTMENTS.map((department) => ({ ...department, organisationId: organisation.id, createdBy: creator })),
      });
      await tx.complianceCategory.createMany({
        data: DEFAULT_COMPLIANCE_CATEGORIES.map((name) => ({ name, organisationId: organisation.id, createdBy: creator })),
      });
      const administrator = await tx.user.create({
        data: {
          organisationId: organisation.id,
          firstName: dto.administrator.firstName,
          lastName: dto.administrator.lastName,
          displayName: `${dto.administrator.firstName} ${dto.administrator.lastName}`.trim(),
          email,
          jobTitle: 'Organisation Administrator',
          createdBy: creator,
        },
      });
      await tx.userRoleAssignment.create({
        data: {
          organisationId: organisation.id,
          userId: administrator.id,
          roleId: roles.find((role) => role.key === ORGANISATION_ADMINISTRATOR_KEY).id,
          scopeType: 'ORGANISATION',
        },
      });
      return { organisation, administratorId: administrator.id };
    });

    await this.credentials.issueInvitation(administratorId);
    await this.audit.record(admin, {
      action: 'organisation.created',
      entityType: 'Organisation',
      entityId: organisation.id,
      organisationId: organisation.id,
    });
    return toOrganisationView(organisation);
  }

  async listForPlatform(query: PaginationOptionsDto): Promise<Paginated<OrganisationView>> {
    const where = {
      ...searchFilter(query.search, ['legalName', 'tradingName', 'contactEmail']),
      ...(query.status ? { status: query.status as never } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.organisation.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.organisation.count({ where }),
    ]);
    return Pagination.of(rows.map(toOrganisationView), total, query) as unknown as Paginated<OrganisationView>;
  }

  async setStatus(admin: RequestUser, id: string, dto: UpdateOrganisationStatusDto): Promise<OrganisationView> {
    await this.requireOrganisation(id);
    const row = await this.prisma.organisation.update({ where: { id }, data: { status: dto.status, updatedBy: CreatorHelper.resolve(admin) } });
    if (dto.status !== 'ACTIVE') {
      await this.prisma.session.updateMany({ where: { user: { organisationId: id }, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    await this.audit.record(admin, { action: `organisation.${dto.status.toLowerCase()}`, entityType: 'Organisation', entityId: id, organisationId: id });
    return toOrganisationView(row);
  }

  async setModules(admin: RequestUser, id: string, dto: UpdateOrganisationModulesDto): Promise<OrganisationView> {
    await this.requireOrganisation(id);
    const row = await this.prisma.organisation.update({ where: { id }, data: { enabledModules: dto.enabledModules, updatedBy: CreatorHelper.resolve(admin) } });
    await this.audit.record(admin, { action: 'organisation.modules.updated', entityType: 'Organisation', entityId: id, organisationId: id });
    return toOrganisationView(row);
  }

  async getOwn(organisationId: string): Promise<OrganisationView> {
    return toOrganisationView(await this.requireOrganisation(organisationId));
  }

  async updateOwn(user: RequestUser, dto: UpdateOrganisationDto): Promise<OrganisationView> {
    const row = await this.prisma.organisation.update({
      where: { id: user.organisationId },
      data: { ...dto, updatedBy: CreatorHelper.resolve(user) },
    });
    await this.audit.record(user, { action: 'organisation.updated', entityType: 'Organisation', entityId: row.id });
    return toOrganisationView(row);
  }

  private async requireOrganisation(id: string) {
    const row = await this.prisma.organisation.findFirst({ where: { id } });
    if (!row) throw new NotFoundException('Organisation not found.');
    return row;
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { PACKAGE_MODULES, type AuthenticatedProfile, type ModuleKey } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';

@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async forUser(userId: string): Promise<AuthenticatedProfile> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId },
      include: { organisation: { select: { id: true, legalName: true, tradingName: true, logoUrl: true, subscriptionPackage: true, enabledModules: true } } },
    });
    if (!user) throw new NotFoundException('Account not found.');
    const modules = user.organisation.enabledModules.length
      ? (user.organisation.enabledModules as ModuleKey[])
      : (PACKAGE_MODULES[user.organisation.subscriptionPackage] ?? []);
    return {
      id: user.id,
      accountType: 'user',
      displayName: user.displayName,
      email: user.email,
      jobTitle: user.jobTitle,
      organisationId: user.organisationId,
      organisationName: user.organisation.tradingName ?? user.organisation.legalName,
      logoUrl: user.organisation.logoUrl,
      enabledModules: modules,
      mustChangePassword: user.mustChangePassword,
      mfaEnabled: user.mfaEnabled,
      access: await this.access.resolve(user.id, user.organisationId),
    };
  }

  async forAdmin(adminId: string): Promise<AuthenticatedProfile> {
    const admin = await this.prisma.platformAdmin.findFirst({ where: { id: adminId } });
    if (!admin) throw new NotFoundException('Account not found.');
    return {
      id: admin.id,
      accountType: 'admin',
      displayName: admin.name,
      email: admin.email,
      jobTitle: 'Platform administrator',
      organisationId: null,
      organisationName: null,
      logoUrl: null,
      enabledModules: [],
      mustChangePassword: false,
      mfaEnabled: false,
      access: { organisation: [], homes: {}, allHomeIds: [] },
    };
  }
}

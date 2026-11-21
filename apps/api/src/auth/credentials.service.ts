import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@growthplug-care/db';
import { generateToken, sha256 } from '@growthplug-care/shared-utils';
import type { InvitationDetails, LoginResult, RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { MailService } from '../mail/mail.service';
import { AuthService } from './auth.service';
import { DEFAULT_INVITATION_HOURS, DEFAULT_RESET_MINUTES } from './constants/auth.constants';
import type { SessionContext } from './interfaces/session-context.interface';

const BCRYPT_ROUNDS = 12;
const INVALID_LINK = 'This link is invalid or has expired. Ask for a new one.';

/** Invitations, password reset and password change. Tokens are single-use and stored hashed. */
@Injectable()
export class CredentialsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
  ) {}

  /** Revokes the user's older unused invitations and emails a fresh link. */
  async issueInvitation(userId: string): Promise<void> {
    const user = await this.prisma.user.findFirstOrThrow({ where: { id: userId }, include: { organisation: true } });
    const hours = Number(this.config.get('INVITATION_TTL_HOURS') ?? DEFAULT_INVITATION_HOURS);
    const token = await this.createToken(userId, 'INVITATION', hours * 60);
    const organisationName = user.organisation.tradingName ?? user.organisation.legalName;
    await this.mail.send({
      to: user.email,
      subject: `You have been invited to GrowthPlug Care – ${organisationName}`,
      heading: `Welcome, ${user.firstName}`,
      paragraphs: [
        `${organisationName} has set up a GrowthPlug Care account for you.`,
        `Choose a password to activate it. This link works once and expires in ${hours} hours.`,
      ],
      actionLabel: 'Set my password',
      actionUrl: `${this.tenantUrl()}/invite/?token=${token}`,
    });
  }

  async describeToken(token: string): Promise<InvitationDetails> {
    const record = await this.findUsableToken(token);
    return {
      email: record.user.email,
      displayName: record.user.displayName,
      organisationName: record.user.organisation.tradingName ?? record.user.organisation.legalName,
      purpose: record.purpose,
    };
  }

  async acceptInvitation(token: string, password: string, context: SessionContext): Promise<LoginResult> {
    const record = await this.findUsableToken(token, 'INVITATION');
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: {
          passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
          accountStatus: 'ACTIVE',
          activatedAt: record.user.activatedAt ?? new Date(),
          failedLoginCount: 0,
          lockedUntil: null,
        },
      }),
      this.prisma.accessToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);
    await this.audit.record(
      { id: record.userId, name: record.user.displayName, organisationId: record.user.organisationId },
      { action: 'user.activated', entityType: 'User', entityId: record.userId },
    );
    return this.auth.completeLogin(record.userId, context);
  }

  /** Always resolves, so the response never reveals whether an email is registered. */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.prisma.user.findFirst({ where: { email: email.trim().toLowerCase(), accountStatus: 'ACTIVE' } });
    if (!user) return;
    const minutes = Number(this.config.get('PASSWORD_RESET_TOKEN_TTL_MINUTES') ?? DEFAULT_RESET_MINUTES);
    const token = await this.createToken(user.id, 'PASSWORD_RESET', minutes);
    await this.mail.send({
      to: user.email,
      subject: 'Reset your GrowthPlug Care password',
      heading: 'Reset your password',
      paragraphs: [`Use the button below to choose a new password. The link works once and expires in ${minutes} minutes.`, 'If you did not ask for this, you can ignore this email.'],
      actionLabel: 'Choose a new password',
      actionUrl: `${this.tenantUrl()}/reset-password/?token=${token}`,
    });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const record = await this.findUsableToken(token, 'PASSWORD_RESET');
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS), failedLoginCount: 0, lockedUntil: null },
      }),
      this.prisma.accessToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.session.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    await this.audit.record(
      { id: record.userId, name: record.user.displayName, organisationId: record.user.organisationId },
      { action: 'auth.password.reset', entityType: 'User', entityId: record.userId },
    );
  }

  async changePassword(user: RequestUser, currentPassword: string, newPassword: string): Promise<void> {
    const record = await this.prisma.user.findFirstOrThrow({ where: { id: user.id } });
    if (!record.passwordHash || !(await bcrypt.compare(currentPassword, record.passwordHash))) {
      throw new BadRequestException('Your current password is not correct.');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS), mustChangePassword: false },
    });
    await this.prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null, id: { not: user.sessionId } },
      data: { revokedAt: new Date() },
    });
    await this.audit.record(user, { action: 'auth.password.changed', entityType: 'User', entityId: user.id });
  }

  private async createToken(userId: string, purpose: 'INVITATION' | 'PASSWORD_RESET', minutes: number): Promise<string> {
    await this.prisma.accessToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } });
    const token = generateToken();
    await this.prisma.accessToken.create({
      data: { userId, purpose, tokenHash: sha256(token), expiresAt: new Date(Date.now() + minutes * 60_000) },
    });
    return token;
  }

  private async findUsableToken(token: string, purpose?: 'INVITATION' | 'PASSWORD_RESET') {
    const record = await this.prisma.accessToken.findFirst({
      where: { tokenHash: sha256(token), usedAt: null, expiresAt: { gt: new Date() }, ...(purpose ? { purpose } : {}) },
      include: { user: { include: { organisation: true } } },
    });
    if (!record || record.user.deletedAt || record.user.accountStatus === 'DEACTIVATED') {
      throw new BadRequestException(INVALID_LINK);
    }
    return record;
  }

  private tenantUrl(): string {
    return this.config.get<string>('TENANT_URL') ?? 'http://localhost:3000';
  }
}

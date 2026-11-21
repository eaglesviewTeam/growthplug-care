import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@growthplug-care/db';
import { buildOtpauthUrl, decryptSecret, encryptSecret, generateTotpSecret, verifyTotp } from '@growthplug-care/shared-utils';
import type { LoginResult, MfaEnrolment, RequestUser, SessionView } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import {
  DEFAULT_SESSION_HOURS,
  LOCKOUT_MINUTES,
  MAX_FAILED_LOGINS,
  MFA_CHALLENGE_MINUTES,
  MFA_ISSUER,
} from './constants/auth.constants';
import type { SessionContext } from './interfaces/session-context.interface';
import { ProfileService } from './profile.service';

const GENERIC_LOGIN_ERROR = 'Incorrect email or password.';
/** Compared against for unknown accounts so response time does not reveal which emails exist. */
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('not-a-real-password', 12);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly profiles: ProfileService,
    private readonly audit: AuditService,
  ) {}

  async login(email: string, password: string, context: SessionContext): Promise<LoginResult> {
    const user = await this.prisma.user.findFirst({ where: { email: email.trim().toLowerCase() }, include: { organisation: { select: { status: true } } } });
    const hash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
    const matches = await bcrypt.compare(password, hash);

    if (!user || !user.passwordHash) throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException('Too many attempts. Try again in a few minutes.');
    }
    if (!matches) {
      await this.registerFailure(user.id, user.failedLoginCount);
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }
    if (user.accountStatus !== 'ACTIVE') throw new ForbiddenException('This account is not active. Contact your administrator.');
    if (user.organisation.status !== 'ACTIVE') throw new ForbiddenException('This organisation is not active.');

    if (user.mfaEnabled) {
      const challengeToken = await this.jwt.signAsync(
        { sub: user.id, purpose: 'mfa' },
        { expiresIn: `${MFA_CHALLENGE_MINUTES}m` as never },
      );
      return { mfaRequired: true, mfaChallengeToken: challengeToken };
    }
    return this.completeLogin(user.id, context);
  }

  async verifyMfa(challengeToken: string, code: string, context: SessionContext): Promise<LoginResult> {
    let payload: { sub: string; purpose?: string };
    try {
      payload = await this.jwt.verifyAsync(challengeToken);
    } catch {
      throw new UnauthorizedException('Your sign-in expired. Please start again.');
    }
    if (payload.purpose !== 'mfa') throw new UnauthorizedException();
    const user = await this.prisma.user.findFirst({ where: { id: payload.sub, accountStatus: 'ACTIVE' } });
    if (!this.codeMatches(user?.mfaSecret ?? null, code)) {
      if (user) await this.registerFailure(user.id, user.failedLoginCount);
      throw new UnauthorizedException('That code is not correct.');
    }
    return this.completeLogin(user.id, context);
  }

  async adminLogin(email: string, password: string): Promise<LoginResult> {
    const admin = await this.prisma.platformAdmin.findFirst({ where: { email: email.trim().toLowerCase(), isActive: true } });
    const matches = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_PASSWORD_HASH);
    if (!admin || !matches) throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    await this.prisma.platformAdmin.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
    const token = await this.jwt.signAsync({ sub: admin.id, accountType: 'admin' }, { expiresIn: '8h' as never });
    await this.audit.record(null, { action: 'admin.login', entityType: 'PlatformAdmin', entityId: admin.id, organisationId: null });
    return { token, profile: await this.profiles.forAdmin(admin.id) };
  }

  /** Opens a session, signs the token and records the sign-in. */
  async completeLogin(userId: string, context: SessionContext): Promise<LoginResult> {
    const hours = Number(this.config.get('SESSION_TTL_HOURS') ?? DEFAULT_SESSION_HOURS);
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date(), failedLoginCount: 0, lockedUntil: null },
    });
    const session = await this.prisma.session.create({
      data: {
        userId,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent?.slice(0, 250) ?? null,
        expiresAt: new Date(Date.now() + hours * 3_600_000),
      },
    });
    const token = await this.jwt.signAsync(
      { sub: userId, accountType: 'user', sessionId: session.id },
      { expiresIn: `${hours}h` as never },
    );
    await this.audit.record(
      { id: user.id, name: user.displayName, organisationId: user.organisationId },
      { action: 'auth.login', entityType: 'User', entityId: user.id, ipAddress: context.ipAddress },
    );
    return { token, profile: await this.profiles.forUser(userId) };
  }

  async logout(user: RequestUser): Promise<void> {
    if (!user.sessionId) return;
    await this.prisma.session.updateMany({ where: { id: user.sessionId, userId: user.id }, data: { revokedAt: new Date() } });
  }

  async listSessions(user: RequestUser): Promise<SessionView[]> {
    const rows = await this.prisma.session.findMany({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: 'desc' },
    });
    return rows.map((row) => ({
      id: row.id,
      userAgent: row.userAgent,
      ipAddress: row.ipAddress,
      lastSeenAt: row.lastSeenAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      current: row.id === user.sessionId,
    }));
  }

  async revokeSession(user: RequestUser, sessionId: string): Promise<void> {
    await this.prisma.session.updateMany({ where: { id: sessionId, userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async revokeOtherSessions(user: RequestUser): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null, id: { not: user.sessionId } },
      data: { revokedAt: new Date() },
    });
  }

  async beginMfaEnrolment(user: RequestUser): Promise<MfaEnrolment> {
    const secret = generateTotpSecret();
    await this.prisma.user.update({ where: { id: user.id }, data: { mfaPendingSecret: encryptSecret(secret, this.encryptionKey()) } });
    return { secret, otpauthUrl: buildOtpauthUrl(secret, user.email, MFA_ISSUER) };
  }

  async confirmMfaEnrolment(user: RequestUser, code: string): Promise<void> {
    const record = await this.prisma.user.findFirst({ where: { id: user.id } });
    if (!this.codeMatches(record?.mfaPendingSecret ?? null, code)) {
      throw new UnauthorizedException('That code is not correct.');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: true, mfaSecret: record.mfaPendingSecret, mfaPendingSecret: null },
    });
    await this.audit.record(user, { action: 'auth.mfa.enabled', entityType: 'User', entityId: user.id });
  }

  async disableMfa(user: RequestUser, code: string): Promise<void> {
    const record = await this.prisma.user.findFirst({ where: { id: user.id } });
    if (!this.codeMatches(record?.mfaSecret ?? null, code)) throw new UnauthorizedException('That code is not correct.');
    await this.prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: false, mfaSecret: null } });
    await this.audit.record(user, { action: 'auth.mfa.disabled', entityType: 'User', entityId: user.id });
  }

  private encryptionKey(): string {
    return this.config.getOrThrow<string>('ENCRYPTION_SECRET');
  }

  private codeMatches(storedSecret: string | null, code: string): boolean {
    return !!storedSecret && verifyTotp(decryptSecret(storedSecret, this.encryptionKey()), code);
  }

  private async registerFailure(userId: string, previousFailures: number): Promise<void> {
    const failures = previousFailures + 1;
    const lock = failures >= MAX_FAILED_LOGINS;
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginCount: lock ? 0 : failures,
        lockedUntil: lock ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000) : undefined,
      },
    });
  }
}

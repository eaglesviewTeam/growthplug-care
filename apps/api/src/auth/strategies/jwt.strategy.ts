import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '@growthplug-care/db';
import type { JwtPayload, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../../access/access.service';
import { SESSION_TOUCH_INTERVAL_MS } from '../constants/auth.constants';

/**
 * The account, its organisation and its session are re-read on every request, so
 * deactivating a user or revoking a session takes effect at once rather than when
 * the token expires.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload & { purpose?: string }): Promise<RequestUser> {
    if (payload.purpose) throw new UnauthorizedException();
    return payload.accountType === 'admin' ? this.validateAdmin(payload) : this.validateUser(payload);
  }

  private async validateAdmin(payload: JwtPayload): Promise<RequestUser> {
    const admin = await this.prisma.platformAdmin.findFirst({ where: { id: payload.sub, isActive: true } });
    if (!admin) throw new UnauthorizedException();
    return {
      id: admin.id,
      accountType: 'admin',
      organisationId: null,
      name: admin.name,
      email: admin.email,
      access: { organisation: [], homes: {}, allHomeIds: [] },
    };
  }

  private async validateUser(payload: JwtPayload): Promise<RequestUser> {
    if (!payload.sessionId) throw new UnauthorizedException();
    const session = await this.prisma.session.findFirst({
      where: { id: payload.sessionId, userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } },
      include: { user: { include: { organisation: { select: { status: true } } } } },
    });
    const user = session?.user;
    if (!user || user.deletedAt || user.accountStatus !== 'ACTIVE' || user.organisation.status !== 'ACTIVE') {
      throw new UnauthorizedException();
    }
    if (Date.now() - session.lastSeenAt.getTime() > SESSION_TOUCH_INTERVAL_MS) {
      await this.prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
    }
    return {
      id: user.id,
      accountType: 'user',
      organisationId: user.organisationId,
      name: user.displayName,
      email: user.email,
      sessionId: session.id,
      mustChangePassword: user.mustChangePassword,
      access: await this.access.resolve(user.id, user.organisationId),
    };
  }
}

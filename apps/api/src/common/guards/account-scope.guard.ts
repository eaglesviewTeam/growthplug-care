import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RequestUser } from '@growthplug-care/shared-types';
import { ACCOUNT_TYPE_KEY, PUBLIC_ROUTE_KEY } from '../constants/metadata-keys.constant';

/**
 * Keeps platform admins on /admin routes and organisation users on the rest, and
 * refuses an organisation user with no organisation so a handler can never reach
 * the database unscoped.
 */
@Injectable()
export class AccountScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE_KEY, targets)) return true;

    const user: RequestUser | undefined = context.switchToHttp().getRequest().user;
    if (!user) throw new ForbiddenException('Authentication required.');

    const required = this.reflector.getAllAndOverride<'user' | 'admin' | 'any'>(ACCOUNT_TYPE_KEY, targets) ?? 'user';
    if (required !== 'any' && user.accountType !== required) throw new ForbiddenException('This account cannot use this route.');
    if (user.accountType === 'user' && !user.organisationId) {
      throw new ForbiddenException('No organisation context on this request.');
    }
    return true;
  }
}

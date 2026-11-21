import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasPermission, permissionKey, type RequestUser } from '@growthplug-care/shared-types';
import { PERMISSION_KEY } from '../constants/metadata-keys.constant';
import type { RequiredPermission } from '../interfaces/required-permission.interface';

/** Enforces @RequirePermission(). A route without it is left to its service. */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<RequiredPermission>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;

    const user: RequestUser | undefined = context.switchToHttp().getRequest().user;
    if (!user) throw new ForbiddenException('Authentication required.');

    const key = permissionKey(required.resource, required.action);
    const allowed =
      required.scope === 'organisation'
        ? user.access.organisation.includes(key)
        : hasPermission(user.access, key);
    if (!allowed) throw new ForbiddenException(`You do not have permission to ${required.action} ${required.resource}.`);
    return true;
  }
}

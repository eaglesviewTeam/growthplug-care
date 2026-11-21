import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestUser => ctx.switchToHttp().getRequest().user,
);

/** Organisation of the signed-in user; the scope guard guarantees it is set. */
export const CurrentOrganisation = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => ctx.switchToHttp().getRequest().user.organisationId,
);

import type { Prisma } from '@growthplug-care/db';
import type { RequestUser } from '@growthplug-care/shared-types';

/** Builds the JSON stored in createdBy / updatedBy / deletedBy. */
export class CreatorHelper {
  static system(): Prisma.InputJsonValue {
    return { id: 'system', name: 'GrowthPlug Care System' };
  }

  static resolve(actor?: Pick<RequestUser, 'id' | 'name' | 'email'>): Prisma.InputJsonValue {
    if (!actor?.id) return CreatorHelper.system();
    return { id: actor.id, name: actor.name || 'Unknown', email: actor.email };
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { careClock, type RequestUser } from '@growthplug-care/shared-types';
import { restrictedHomeIds } from './helpers/care-scope.helper';

/**
 * Narrows carers to the residents they are responsible for. Someone who may record care in a home but
 * neither edit nor approve it sees only residents assigned to them there.
 */
@Injectable()
export class CareScopeService {
  constructor(private readonly prisma: PrismaService) {}

  /** For records that carry careHomeId and residentId. */
  async records(user: RequestUser) {
    return this.fragment(user, 'residentId');
  }

  /** For the resident table itself. */
  async residents(user: RequestUser) {
    return this.fragment(user, 'id');
  }

  restrictedHomes(user: RequestUser): string[] {
    return restrictedHomeIds(user.access);
  }

  /** Residents the user is responsible for today. */
  async assignedResidentIds(user: Pick<RequestUser, 'id' | 'organisationId'>): Promise<string[]> {
    const today = new Date(careClock(new Date()).date);
    const rows = await this.prisma.careAssignment.findMany({
      where: { organisationId: user.organisationId as string, userId: user.id, startsOn: { lte: today }, OR: [{ endsOn: null }, { endsOn: { gte: today } }] },
      select: { residentId: true },
    });
    return [...new Set(rows.map((row) => row.residentId))];
  }

  private async fragment(user: RequestUser, field: 'id' | 'residentId') {
    const restricted = this.restrictedHomes(user);
    if (!restricted.length) return {};
    return { AND: [{ OR: [{ careHomeId: { notIn: restricted } }, { [field]: { in: await this.assignedResidentIds(user) } }] }] };
  }
}

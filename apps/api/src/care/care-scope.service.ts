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

  /** Residents the user is responsible for now: assigned to them, or covered by their published shift. */
  async assignedResidentIds(user: Pick<RequestUser, 'id' | 'organisationId'>): Promise<string[]> {
    const now = new Date();
    const today = new Date(careClock(now).date);
    const organisationId = user.organisationId as string;
    const [assignments, shifts] = await Promise.all([
      this.prisma.careAssignment.findMany({ where: { organisationId, userId: user.id, startsOn: { lte: today }, OR: [{ endsOn: null }, { endsOn: { gte: today } }] }, select: { residentId: true } }),
      this.prisma.rotaShift.findMany({ where: { organisationId, userId: user.id, status: 'PUBLISHED', OR: [{ shiftDate: today }, { startAt: { lte: now }, endAt: { gte: now } }] }, select: { residentIds: true } }),
    ]);
    return [...new Set([...assignments.map((row) => row.residentId), ...shifts.flatMap((row) => row.residentIds)])];
  }

  private async fragment(user: RequestUser, field: 'id' | 'residentId') {
    const restricted = this.restrictedHomes(user);
    if (!restricted.length) return {};
    return { AND: [{ OR: [{ careHomeId: { notIn: restricted } }, { [field]: { in: await this.assignedResidentIds(user) } }] }] };
  }
}

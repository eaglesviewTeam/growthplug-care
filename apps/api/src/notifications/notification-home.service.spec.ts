import type { PrismaService } from '@growthplug-care/db';
import { NotificationHomeService } from './notification-home.service';

const ID = '7c8e1c65-716f-4af2-a266-51a8d939bff4';

function serviceWith(records: Record<string, { careHomeId: string | null } | null>) {
  const calls: Array<{ model: string; id: string }> = [];
  const prisma = new Proxy({}, {
    get: (_target, model: string) => ({
      findFirst: async ({ where }: { where: { id: string } }) => {
        calls.push({ model, id: where.id });
        return records[model] ?? null;
      },
    }),
  });
  return { service: new NotificationHomeService(prisma as unknown as PrismaService), calls };
}

describe('NotificationHomeService', () => {
  it('finds the care home of the record a link opens', async () => {
    const { service, calls } = serviceWith({ incident: { careHomeId: 'home-1' } });
    expect(await service.fromLink(`/incidents/detail/?id=${ID}`)).toBe('home-1');
    expect(calls).toEqual([{ model: 'incident', id: ID }]);
  });

  it('knows each kind of record by its path, with or without a trailing slash', async () => {
    const { service } = serviceWith({ complianceAssignment: { careHomeId: 'home-2' }, transportBooking: { careHomeId: 'home-3' } });
    expect(await service.fromLink(`/compliance/detail?id=${ID}`)).toBe('home-2');
    expect(await service.fromLink(`/transport/bookings/detail/?id=${ID}`)).toBe('home-3');
  });

  it('gives no care home for a list page, a missing link or an unknown path', async () => {
    const { service, calls } = serviceWith({ incident: { careHomeId: 'home-1' } });
    expect(await service.fromLink('/my-tasks')).toBeNull();
    expect(await service.fromLink('/compliance/approvals/')).toBeNull();
    expect(await service.fromLink(null)).toBeNull();
    expect(await service.fromLink(`/somewhere-else/detail/?id=${ID}`)).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('does not look anything up for an id that is not a record id', async () => {
    const { service, calls } = serviceWith({ incident: { careHomeId: 'home-1' } });
    expect(await service.fromLink('/incidents/detail/?id=not-an-id')).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('gives no care home when the record has none or cannot be found', async () => {
    const { service } = serviceWith({ document: { careHomeId: null } });
    expect(await service.fromLink(`/documents/detail/?id=${ID}`)).toBeNull();
    expect(await service.fromLink(`/risks/detail/?id=${ID}`)).toBeNull();
  });
});

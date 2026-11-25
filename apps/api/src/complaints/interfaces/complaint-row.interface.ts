import type { Prisma } from '@growthplug-care/db';

/** A complaint as stored, with the names the screens need. */
export type ComplaintRow = Prisma.ComplaintGetPayload<{ include: { careHome: { select: { name: true } }; handler: { select: { displayName: true } } } }>;

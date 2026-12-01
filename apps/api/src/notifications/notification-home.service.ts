import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { NOTIFICATION_LINK_RECORDS } from './constants/notification-home.constants';

const RECORD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type HomeLookup = { findFirst: (args: { where: { id: string }; select: { careHomeId: true } }) => Promise<{ careHomeId: string | null } | null> };

/** Works out which care home a notification is about, from the record its link opens. */
@Injectable()
export class NotificationHomeService {
  constructor(private readonly prisma: PrismaService) {}

  /** The care home of the linked record, or null when the link is not to a single record or the record has no home. */
  async fromLink(link: string | null | undefined): Promise<string | null> {
    if (!link) return null;
    const [path, query = ''] = link.split('?');
    const model = NOTIFICATION_LINK_RECORDS[path.replace(/\/+$/, '')];
    const id = new URLSearchParams(query).get('id');
    if (!model || !id || !RECORD_ID.test(id)) return null;
    const delegate = (this.prisma as unknown as Record<string, HomeLookup | undefined>)[model];
    if (!delegate) return null;
    try {
      return (await delegate.findFirst({ where: { id }, select: { careHomeId: true } }))?.careHomeId ?? null;
    } catch {
      return null;
    }
  }
}

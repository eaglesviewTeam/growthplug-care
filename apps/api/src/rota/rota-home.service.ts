import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { DEFAULT_ROTA_SETTINGS, type PermissionKey, type RequestUser, type RotaSettingsView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { NotificationsService } from '../notifications/notifications.service';

/** Things every part of the schedule needs: the home check, its settings and telling people. */
@Injectable()
export class RotaHomeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly notifications: NotificationsService,
  ) {}

  async require(user: RequestUser, key: PermissionKey, careHomeId: string): Promise<void> {
    this.access.assertHome(user, key, careHomeId);
    if (!(await this.prisma.careHome.count({ where: { id: careHomeId, organisationId: user.organisationId as string } }))) throw new NotFoundException('Care home not found.');
  }

  async settings(careHomeId: string): Promise<RotaSettingsView> {
    const row = await this.prisma.rotaSettings.findUnique({ where: { careHomeId } });
    if (!row) return DEFAULT_ROTA_SETTINGS;
    const { maximumWeeklyHours, minimumRestHours, lateGraceMinutes, overtimeThreshold, paidBreaks, geolocationEnabled, latitude, longitude, geofenceMetres, otherAbsenceTypes } = row;
    return { maximumWeeklyHours, minimumRestHours, lateGraceMinutes, overtimeThreshold, paidBreaks, geolocationEnabled, latitude, longitude, geofenceMetres, otherAbsenceTypes };
  }

  /** Wording stays generic: no absence reasons or resident detail in notifications. */
  async tell(organisationId: string, userIds: Array<string | null>, title: string, detail: string, link: string): Promise<void> {
    const ids = [...new Set(userIds.filter((id): id is string => !!id))];
    if (ids.length) await this.notifications.notify(organisationId, ids, { type: 'rota.changed', title, body: detail, link });
  }

  async tellManagers(organisationId: string, careHomeId: string, title: string, detail: string, link: string, excludeUserId?: string): Promise<void> {
    const ids = await this.access.usersWithPermission(organisationId, 'rota:approve', careHomeId);
    await this.tell(organisationId, ids.filter((id) => id !== excludeUserId), title, detail, link);
  }
}

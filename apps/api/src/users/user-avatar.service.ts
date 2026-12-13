import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { PrismaService } from '@growthplug-care/db';
import { hasPermission, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { STORAGE_PROVIDER, type StorageProvider } from '../storage/interfaces/storage-provider.interface';
import { AVATAR_MAX_BYTES, AVATAR_MIME_BY_EXTENSION, AVATAR_TYPES } from './constants/user-avatar.constants';

export interface AvatarFileInput {
  mimetype: string;
  size: number;
  buffer: Buffer;
}

/** A person's profile photo. Anyone signed in can see it; only the person, or someone who can edit users, can change it. */
@Injectable()
export class UserAvatarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  /** The photo, or null when the person has none. */
  async read(actor: RequestUser, id: string): Promise<{ stream: Readable; mimeType: string } | null> {
    const row = await this.prisma.user.findFirst({ where: { id, ...scopeToOrganisation(actor.organisationId) }, select: { profileImageUrl: true } });
    if (!row) throw new NotFoundException('Person not found.');
    if (!row.profileImageUrl) return null;
    // Demo staff point at a public sample photo; everyone else has a file in our own storage.
    if (/^https:\/\//.test(row.profileImageUrl)) {
      const response = await fetch(row.profileImageUrl).catch(() => null);
      if (!response?.ok || !response.body) return null;
      return { stream: Readable.fromWeb(response.body as never), mimeType: response.headers.get('content-type') ?? 'image/jpeg' };
    }
    const extension = row.profileImageUrl.split('.').pop() ?? '';
    return { stream: await this.storage.read(row.profileImageUrl), mimeType: AVATAR_MIME_BY_EXTENSION[extension] ?? 'image/jpeg' };
  }

  async save(actor: RequestUser, id: string, file: AvatarFileInput | undefined): Promise<{ saved: true }> {
    await this.assertMayChange(actor, id);
    if (!file) throw new BadRequestException('Choose a photo to upload.');
    const extension = AVATAR_TYPES[file.mimetype];
    if (!extension) throw new BadRequestException('Use a JPG, PNG or WebP photo.');
    if (file.size > AVATAR_MAX_BYTES) throw new BadRequestException(`Photos can be up to ${AVATAR_MAX_BYTES / 1024 / 1024} MB.`);
    const existing = await this.prisma.user.findFirst({ where: { id, ...scopeToOrganisation(actor.organisationId) }, select: { profileImageUrl: true } });
    if (!existing) throw new NotFoundException('Person not found.');
    const key = `${actor.organisationId}/avatars/${id}-${randomUUID()}.${extension}`;
    await this.storage.save(key, file.buffer);
    await this.prisma.user.update({ where: { id }, data: { profileImageUrl: key } });
    if (existing.profileImageUrl && !existing.profileImageUrl.startsWith('http')) await this.storage.remove(existing.profileImageUrl).catch(() => undefined);
    await this.audit.record(actor, { action: 'user.photo.changed', entityType: 'User', entityId: id });
    return { saved: true };
  }

  async remove(actor: RequestUser, id: string): Promise<void> {
    await this.assertMayChange(actor, id);
    const existing = await this.prisma.user.findFirst({ where: { id, ...scopeToOrganisation(actor.organisationId) }, select: { profileImageUrl: true } });
    if (!existing) throw new NotFoundException('Person not found.');
    await this.prisma.user.update({ where: { id }, data: { profileImageUrl: null } });
    if (existing.profileImageUrl && !existing.profileImageUrl.startsWith('http')) await this.storage.remove(existing.profileImageUrl).catch(() => undefined);
    await this.audit.record(actor, { action: 'user.photo.removed', entityType: 'User', entityId: id });
  }

  private async assertMayChange(actor: RequestUser, id: string) {
    if (actor.id !== id && !hasPermission(actor.access, 'user:edit')) throw new ForbiddenException('You can only change your own photo.');
  }
}

import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { UserAvatarService } from './user-avatar.service';

const actor = (id: string, permissions: string[] = []) => ({ id, name: 'A', organisationId: 'org', access: { organisation: permissions, homes: {}, allHomeIds: [] } }) as unknown as RequestUser;
const photo = { mimetype: 'image/png', size: 1000, buffer: Buffer.from('x') };

function build(existingKey: string | null = null) {
  const prisma = { user: { findFirst: jest.fn().mockResolvedValue({ profileImageUrl: existingKey }), update: jest.fn() } };
  const storage = { save: jest.fn(), read: jest.fn(), remove: jest.fn().mockResolvedValue(undefined) };
  const audit = { record: jest.fn() };
  return { prisma, storage, audit, service: new UserAvatarService(prisma as never, audit as never, storage as never) };
}

describe('UserAvatarService', () => {
  it('lets a person change their own photo and removes the old file', async () => {
    const { service, storage, prisma } = build('org/avatars/old.png');
    await service.save(actor('u1'), 'u1', photo);
    expect(storage.save).toHaveBeenCalledTimes(1);
    expect(prisma.user.update).toHaveBeenCalled();
    expect(storage.remove).toHaveBeenCalledWith('org/avatars/old.png');
  });

  it('stops someone changing another person’s photo without edit access', async () => {
    const { service } = build();
    await expect(service.save(actor('u2'), 'u1', photo)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses anything that is not a JPG, PNG or WebP', async () => {
    const { service } = build();
    await expect(service.save(actor('u1'), 'u1', { ...photo, mimetype: 'application/pdf' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns nothing for someone with no photo', async () => {
    const { service } = build(null);
    expect(await service.read(actor('u1'), 'u1')).toBeNull();
  });
});

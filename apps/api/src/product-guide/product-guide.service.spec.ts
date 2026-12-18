import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { ProductGuideService } from './product-guide.service';

const actor = { id: 'admin-1', name: 'Admin', organisationId: null } as unknown as RequestUser;
const png = { mimetype: 'image/png', size: 1000, buffer: Buffer.from('x') };

function build(existing: Array<{ sortOrder: number }> = []) {
  const prisma = {
    productGuideImage: {
      findMany: jest.fn().mockResolvedValue(existing),
      findUnique: jest.fn().mockResolvedValue({ id: 'i1', storageKey: 'product-guide/a.png', mimeType: 'image/png' }),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'i1', ...data })),
      update: jest.fn(),
      delete: jest.fn().mockResolvedValue({}),
    },
    productGuideSectionText: { findMany: jest.fn().mockResolvedValue([]), upsert: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({}) },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const storage = { save: jest.fn().mockResolvedValue(undefined), read: jest.fn(), remove: jest.fn().mockResolvedValue(undefined) };
  return { service: new ProductGuideService(prisma as never, audit as never, storage as never), prisma, audit, storage };
}

describe('ProductGuideService', () => {
  it('stores a screenshot under the shared product-guide folder and audits it without an organisation', async () => {
    const { service, storage, audit } = build();
    const view = await service.addImage(actor, { guideKey: 'manager', sectionId: 'drills', caption: ' The drill ' }, png);
    expect(storage.save).toHaveBeenCalledWith(expect.stringMatching(/^product-guide\/.+\.png$/), png.buffer);
    expect(view).toMatchObject({ guideKey: 'manager', sectionId: 'drills', caption: 'The drill', sortOrder: 0 });
    expect(audit.record).toHaveBeenCalledWith(actor, expect.objectContaining({ action: 'productGuide.image.added', organisationId: null }));
  });

  it('puts a new screenshot after the ones already there', async () => {
    const { service } = build([{ sortOrder: 0 }, { sortOrder: 4 }]);
    expect((await service.addImage(actor, { guideKey: 'manager', sectionId: 'drills' }, png)).sortOrder).toBe(5);
  });

  it.each([
    ['a missing file', undefined],
    ['an unsupported type', { ...png, mimetype: 'image/svg+xml' }],
    ['a file that is too large', { ...png, size: 6 * 1024 * 1024 }],
  ])('refuses %s without storing anything', async (_label, file) => {
    const { service, storage } = build();
    await expect(service.addImage(actor, { guideKey: 'manager', sectionId: 'drills' }, file as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('refuses a ninth screenshot in one section', async () => {
    const { service } = build(Array.from({ length: 8 }, (_, index) => ({ sortOrder: index })));
    await expect(service.addImage(actor, { guideKey: 'manager', sectionId: 'drills' }, png)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('deletes the file when a screenshot is removed, and reports a missing one', async () => {
    const { service, storage, prisma } = build();
    await service.removeImage(actor, 'i1');
    expect(storage.remove).toHaveBeenCalledWith('product-guide/a.png');
    prisma.productGuideImage.findUnique.mockResolvedValueOnce(null);
    await expect(service.removeImage(actor, 'gone')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('saves checked wording and refuses an empty title', async () => {
    const { service, prisma } = build();
    await service.saveSectionText(actor, 'manager', 'drills', { title: ' Drills ', summary: 'S', blocks: [{ type: 'paragraph', text: 'Hi' }] });
    expect(prisma.productGuideSectionText.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { guideKey_sectionId: { guideKey: 'manager', sectionId: 'drills' } } }));
    await expect(service.saveSectionText(actor, 'manager', 'drills', { title: '  ', summary: '', blocks: [{ type: 'paragraph', text: 'Hi' }] })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('resets wording by deleting the edit', async () => {
    const { service, prisma } = build();
    await service.resetSectionText(actor, 'manager', 'drills');
    expect(prisma.productGuideSectionText.deleteMany).toHaveBeenCalledWith({ where: { guideKey: 'manager', sectionId: 'drills' } });
  });
});

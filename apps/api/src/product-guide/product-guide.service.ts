import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Readable } from 'stream';
import { PrismaService, Prisma } from '@growthplug-care/db';
import { PRODUCT_GUIDE_LIMITS, type ProductGuideBlock, type ProductGuideImageView, type ProductGuideMedia, type ProductGuideSectionTextView, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { STORAGE_PROVIDER, type StorageProvider } from '../storage/interfaces/storage-provider.interface';
import { GUIDE_IMAGE_MIME_BY_EXTENSION, GUIDE_IMAGE_TYPES, GUIDE_STORAGE_FOLDER } from './constants/product-guide.constants';
import type { AddGuideImageDto, SaveGuideSectionTextDto, UpdateGuideImageDto } from './dto/product-guide.dto';
import { validateGuideBlocks } from './helpers/guide-blocks.helper';

export interface GuideImageFileInput {
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const toImageView = (row: { id: string; guideKey: string; sectionId: string; caption: string; sortOrder: number }): ProductGuideImageView => ({
  id: row.id,
  guideKey: row.guideKey,
  sectionId: row.sectionId,
  caption: row.caption,
  sortOrder: row.sortOrder,
});

/**
 * Screenshots and edited wording for the Product Guide. The guides themselves are built into the apps; this is only
 * what a platform admin has added or changed, shared by every organisation. Anyone signed in may read it.
 */
@Injectable()
export class ProductGuideService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  async media(): Promise<ProductGuideMedia> {
    const [images, sections] = await Promise.all([
      this.prisma.productGuideImage.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
      this.prisma.productGuideSectionText.findMany(),
    ]);
    return {
      images: images.map(toImageView),
      sections: sections.map((row): ProductGuideSectionTextView => ({ guideKey: row.guideKey, sectionId: row.sectionId, title: row.title, summary: row.summary, blocks: row.blocks as unknown as ProductGuideBlock[] })),
    };
  }

  async readImage(id: string): Promise<{ stream: Readable; mimeType: string }> {
    const row = await this.prisma.productGuideImage.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Screenshot not found.');
    return { stream: await this.storage.read(row.storageKey), mimeType: row.mimeType };
  }

  async addImage(actor: RequestUser, dto: AddGuideImageDto, file: GuideImageFileInput | undefined): Promise<ProductGuideImageView> {
    if (!file) throw new BadRequestException('Choose a screenshot to upload.');
    const extension = GUIDE_IMAGE_TYPES[file.mimetype];
    if (!extension) throw new BadRequestException('Use a JPG, PNG or WebP screenshot.');
    if (file.size > PRODUCT_GUIDE_LIMITS.imageBytes) throw new BadRequestException(`Screenshots can be up to ${PRODUCT_GUIDE_LIMITS.imageBytes / 1024 / 1024} MB.`);
    const existing = await this.prisma.productGuideImage.findMany({ where: { guideKey: dto.guideKey, sectionId: dto.sectionId }, select: { sortOrder: true } });
    if (existing.length >= PRODUCT_GUIDE_LIMITS.imagesPerSection) throw new BadRequestException(`A section can hold up to ${PRODUCT_GUIDE_LIMITS.imagesPerSection} screenshots.`);
    const storageKey = `${GUIDE_STORAGE_FOLDER}/${randomUUID()}.${extension}`;
    await this.storage.save(storageKey, file.buffer);
    const row = await this.prisma.productGuideImage.create({
      data: { guideKey: dto.guideKey, sectionId: dto.sectionId, storageKey, mimeType: GUIDE_IMAGE_MIME_BY_EXTENSION[extension] ?? file.mimetype, caption: dto.caption?.trim() ?? '', sortOrder: existing.reduce((highest, item) => Math.max(highest, item.sortOrder + 1), 0), uploadedById: actor.id },
    });
    await this.audit.record(actor, { action: 'productGuide.image.added', entityType: 'ProductGuideImage', entityId: row.id, organisationId: null, metadata: { guideKey: dto.guideKey, sectionId: dto.sectionId } });
    return toImageView(row);
  }

  async updateImage(actor: RequestUser, id: string, dto: UpdateGuideImageDto): Promise<ProductGuideImageView> {
    const row = await this.prisma.productGuideImage.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Screenshot not found.');
    const updated = await this.prisma.productGuideImage.update({ where: { id }, data: { ...(dto.caption !== undefined ? { caption: dto.caption.trim() } : {}), ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}) } });
    await this.audit.record(actor, { action: 'productGuide.image.updated', entityType: 'ProductGuideImage', entityId: id, organisationId: null });
    return toImageView(updated);
  }

  async removeImage(actor: RequestUser, id: string): Promise<void> {
    const row = await this.prisma.productGuideImage.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Screenshot not found.');
    await this.prisma.productGuideImage.delete({ where: { id } });
    await this.storage.remove(row.storageKey).catch(() => undefined);
    await this.audit.record(actor, { action: 'productGuide.image.removed', entityType: 'ProductGuideImage', entityId: id, organisationId: null });
  }

  async saveSectionText(actor: RequestUser, guideKey: string, sectionId: string, dto: SaveGuideSectionTextDto): Promise<ProductGuideSectionTextView> {
    const title = dto.title.trim();
    const summary = dto.summary.trim();
    if (!title) throw new BadRequestException('A section needs a title.');
    const blocks = validateGuideBlocks(dto.blocks);
    const data = { title, summary, blocks: blocks as unknown as Prisma.InputJsonValue, updatedById: actor.id };
    await this.prisma.productGuideSectionText.upsert({ where: { guideKey_sectionId: { guideKey, sectionId } }, create: { guideKey, sectionId, ...data }, update: data });
    await this.audit.record(actor, { action: 'productGuide.text.saved', entityType: 'ProductGuideSection', entityId: `${guideKey}/${sectionId}`, organisationId: null });
    return { guideKey, sectionId, title, summary, blocks };
  }

  /** Drops the edit, so the section shows its built-in wording again. */
  async resetSectionText(actor: RequestUser, guideKey: string, sectionId: string): Promise<void> {
    await this.prisma.productGuideSectionText.deleteMany({ where: { guideKey, sectionId } });
    await this.audit.record(actor, { action: 'productGuide.text.reset', entityType: 'ProductGuideSection', entityId: `${guideKey}/${sectionId}`, organisationId: null });
  }
}

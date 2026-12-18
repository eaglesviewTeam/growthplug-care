import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { PRODUCT_GUIDE_LIMITS, type RequestUser } from '@growthplug-care/shared-types';
import { AccountType } from '../common/decorators/account-type.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AddGuideImageDto, SaveGuideSectionTextDto, UpdateGuideImageDto } from './dto/product-guide.dto';
import { ProductGuideService, type GuideImageFileInput } from './product-guide.service';
import { GuideIdPipe } from './helpers/guide-id.pipe';

/** What the guides show on top of their built-in text. Open to any signed-in account, organisation users and platform admins alike. */
@AccountType('any')
@Controller('guides')
export class ProductGuideReadController {
  constructor(private readonly guides: ProductGuideService) {}

  @Get('media')
  media() {
    return this.guides.media();
  }

  @Get('images/:id')
  async image(@Param('id') id: string, @Res() response: Response) {
    const image = await this.guides.readImage(id);
    response.setHeader('Content-Type', image.mimeType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, max-age=300');
    image.stream.pipe(response);
  }
}

/** Editing the guides. Any platform admin may, always: there is no separate permission to hold. */
@AccountType('admin')
@Controller('admin/guides')
export class ProductGuideAdminController {
  constructor(private readonly guides: ProductGuideService) {}

  @Post('images')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: PRODUCT_GUIDE_LIMITS.imageBytes, files: 1 } }))
  addImage(@CurrentUser() actor: RequestUser, @Body() dto: AddGuideImageDto, @UploadedFile() file: GuideImageFileInput) {
    return this.guides.addImage(actor, dto, file);
  }

  @Patch('images/:id')
  updateImage(@CurrentUser() actor: RequestUser, @Param('id') id: string, @Body() dto: UpdateGuideImageDto) {
    return this.guides.updateImage(actor, id, dto);
  }

  @Delete('images/:id')
  @HttpCode(204)
  async removeImage(@CurrentUser() actor: RequestUser, @Param('id') id: string) {
    await this.guides.removeImage(actor, id);
  }

  @Put('sections/:guideKey/:sectionId')
  saveText(@CurrentUser() actor: RequestUser, @Param('guideKey', GuideIdPipe) guideKey: string, @Param('sectionId', GuideIdPipe) sectionId: string, @Body() dto: SaveGuideSectionTextDto) {
    return this.guides.saveSectionText(actor, guideKey, sectionId, dto);
  }

  @Delete('sections/:guideKey/:sectionId')
  @HttpCode(204)
  async resetText(@CurrentUser() actor: RequestUser, @Param('guideKey', GuideIdPipe) guideKey: string, @Param('sectionId', GuideIdPipe) sectionId: string) {
    await this.guides.resetSectionText(actor, guideKey, sectionId);
  }
}

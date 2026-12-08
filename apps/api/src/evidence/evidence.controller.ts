import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { PREVIEWABLE_MIME_TYPES, type RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { MAX_UPLOAD_BYTES } from './constants/evidence.constants';
import { ListEvidenceDto, UploadEvidenceDto, VerifyEvidenceDto } from './dto/evidence.dto';
import { EvidenceService, type UploadedFileInput } from './evidence.service';

@Controller('evidence')
export class EvidenceController {
  constructor(private readonly evidence: EvidenceService) {}

  @Get()
  @RequirePermission('evidence', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListEvidenceDto) {
    return this.evidence.list(user, query);
  }

  @Post()
  @RequirePermission('evidence', 'create')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  upload(@CurrentUser() user: RequestUser, @UploadedFile() file: UploadedFileInput, @Body() dto: UploadEvidenceDto) {
    return this.evidence.upload(user, file, dto);
  }

  @Get(':id/download')
  @RequirePermission('evidence', 'view')
  async download(@CurrentUser() user: RequestUser, @Param('id') id: string, @Res() response: Response) {
    const file = await this.evidence.download(user, id);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.fileName)}"`);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    file.stream.pipe(response);
  }

  /** Shows a PDF, image or text file in the browser so it can be checked without downloading it. */
  @Get(':id/preview')
  @RequirePermission('evidence', 'view')
  async preview(@CurrentUser() user: RequestUser, @Param('id') id: string, @Res() response: Response) {
    const file = await this.evidence.download(user, id);
    if (!(PREVIEWABLE_MIME_TYPES as readonly string[]).includes(file.mimeType)) {
      file.stream.destroy();
      throw new BadRequestException('This type of file cannot be previewed. Download it instead.');
    }
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.fileName)}"`);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
    response.setHeader('Cache-Control', 'private, no-store');
    file.stream.pipe(response);
  }

  @Patch(':id/verify')
  @RequirePermission('evidence', 'verify')
  verify(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: VerifyEvidenceDto) {
    return this.evidence.verify(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('evidence', 'archive')
  async remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.evidence.remove(user, id);
  }
}

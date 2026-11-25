import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, Res, UploadedFile, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { MAX_UPLOAD_BYTES } from '../evidence/constants/evidence.constants';
import type { UploadedFileInput } from '../evidence/evidence.service';
import { MAX_ATTACH_FILES, MAX_IMPORT_BYTES } from './constants/import.constants';
import { CreateImportDto, InspectImportDto, ListImportRowsDto, ListImportsDto, RejectImportDto, RollbackImportDto, SaveMappingDto, SignOffDto, TemplateQueryDto } from './dto/import.dto';
import { ImportsService, type UploadedImportFile } from './imports.service';

function sendFile(response: Response, file: { fileName: string; content: Buffer | string; contentType: string }) {
  response.setHeader('Content-Type', file.contentType);
  response.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.fileName)}"`);
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  // A byte-order mark makes Excel read a CSV as UTF-8.
  response.end(typeof file.content === 'string' ? `\ufeff${file.content}` : file.content);
}

/** Data migration. Fixed paths come before :id. Creating and approving need the permission held organisation-wide. */
@Controller('imports')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Get('entities')
  @RequirePermission('dataImport', 'view', 'organisation')
  entities() {
    return this.imports.entities();
  }

  @Get('templates/:entity')
  @RequirePermission('dataImport', 'view', 'organisation')
  template(@Param('entity') entity: string, @Query() query: TemplateQueryDto, @Res() response: Response) {
    sendFile(response, this.imports.template(entity, query.example === 'true', query.format === 'xlsx' ? 'xlsx' : 'csv'));
  }

  @Get()
  @RequirePermission('dataImport', 'view', 'organisation')
  list(@CurrentUser() user: RequestUser, @Query() query: ListImportsDto) {
    return this.imports.list(user, query);
  }

  @Post()
  @RequirePermission('dataImport', 'create', 'organisation')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: MAX_IMPORT_BYTES, files: 1 } }))
  create(@CurrentUser() user: RequestUser, @UploadedFile() file: UploadedImportFile, @Body() dto: CreateImportDto) {
    return this.imports.create(user, file, dto);
  }

  /** Reads a chosen file without storing it, so the right worksheet can be picked first. */
  @Post('inspect')
  @HttpCode(200)
  @RequirePermission('dataImport', 'create', 'organisation')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: MAX_IMPORT_BYTES, files: 1 } }))
  inspect(@UploadedFile() file: UploadedImportFile, @Body() dto: InspectImportDto) {
    return this.imports.inspect(file, dto.sheet);
  }

  @Get(':id')
  @RequirePermission('dataImport', 'view', 'organisation')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.imports.get(user, id);
  }

  @Put(':id/mapping')
  @RequirePermission('dataImport', 'create', 'organisation')
  saveMapping(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SaveMappingDto) {
    return this.imports.saveMapping(user, id, dto);
  }

  @Post(':id/validate')
  @HttpCode(200)
  @RequirePermission('dataImport', 'create', 'organisation')
  validate(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.imports.validate(user, id);
  }

  @Get(':id/rows')
  @RequirePermission('dataImport', 'view', 'organisation')
  rows(@CurrentUser() user: RequestUser, @Param('id') id: string, @Query() query: ListImportRowsDto) {
    return this.imports.rows(user, id, query);
  }

  @Get(':id/exceptions')
  @RequirePermission('dataImport', 'view', 'organisation')
  async exceptions(@CurrentUser() user: RequestUser, @Param('id') id: string, @Res() response: Response) {
    const file = await this.imports.exceptions(user, id);
    sendFile(response, { ...file, contentType: 'text/csv; charset=utf-8' });
  }

  /** A dry run: what the import would do, with nothing written. */
  @Post(':id/preview')
  @HttpCode(200)
  @RequirePermission('dataImport', 'create', 'organisation')
  preview(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.imports.preview(user, id);
  }

  @Get(':id/rollback')
  @RequirePermission('dataImport', 'approve', 'organisation')
  rollbackCheck(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.imports.rollbackCheck(user, id);
  }

  @Post(':id/rollback')
  @HttpCode(200)
  @RequirePermission('dataImport', 'approve', 'organisation')
  rollback(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RollbackImportDto) {
    return this.imports.rollback(user, id, dto.reason);
  }

  @Get(':id/attachments')
  @RequirePermission('dataImport', 'view', 'organisation')
  attachmentStatus(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.imports.attachmentStatus(user, id);
  }

  @Post(':id/attachments')
  @RequirePermission('dataImport', 'create', 'organisation')
  @UseInterceptors(FilesInterceptor('files', MAX_ATTACH_FILES, { storage: memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: MAX_ATTACH_FILES } }))
  attachFiles(@CurrentUser() user: RequestUser, @Param('id') id: string, @UploadedFiles() files: UploadedFileInput[]) {
    return this.imports.attachFiles(user, id, files);
  }

  @Post(':id/stage')
  @HttpCode(200)
  @RequirePermission('dataImport', 'create', 'organisation')
  stage(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.imports.stage(user, id);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @RequirePermission('dataImport', 'approve', 'organisation')
  approve(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.imports.approve(user, id);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @RequirePermission('dataImport', 'create', 'organisation')
  reject(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RejectImportDto) {
    return this.imports.reject(user, id, dto);
  }

  @Post(':id/import')
  @HttpCode(200)
  @RequirePermission('dataImport', 'approve', 'organisation')
  runImport(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.imports.runImport(user, id);
  }

  @Post(':id/sign-off')
  @HttpCode(200)
  @RequirePermission('dataImport', 'approve', 'organisation')
  signOff(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SignOffDto) {
    return this.imports.signOff(user, id, dto);
  }
}

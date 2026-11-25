import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { MAX_IMPORT_BYTES } from './constants/import.constants';
import { CreateImportDto, ListImportRowsDto, ListImportsDto, RejectImportDto, SaveMappingDto, SignOffDto } from './dto/import.dto';
import { ImportsService, type UploadedImportFile } from './imports.service';

function sendCsv(response: Response, fileName: string, content: string) {
  response.setHeader('Content-Type', 'text/csv; charset=utf-8');
  response.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.end(`﻿${content}`);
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
  template(@Param('entity') entity: string, @Query('example') example: string | undefined, @Res() response: Response) {
    const file = this.imports.template(entity, example === 'true');
    sendCsv(response, file.fileName, file.content);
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
    sendCsv(response, file.fileName, file.content);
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

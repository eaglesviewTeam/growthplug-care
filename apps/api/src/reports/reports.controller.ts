import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { ExportReportDto, RunReportDto } from './dto/report.dto';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  @RequirePermission('report', 'view')
  catalogue(@CurrentUser() user: RequestUser) {
    return this.reports.catalogue(user);
  }

  @Get(':key/categories')
  @RequirePermission('report', 'view')
  categories(@CurrentUser() user: RequestUser, @Param('key') key: string) {
    return this.reports.categories(user, key);
  }

  @Get(':key/export')
  @RequirePermission('report', 'export')
  async export(@CurrentUser() user: RequestUser, @Param('key') key: string, @Query() query: ExportReportDto, @Res() response: Response) {
    const { fileName, contentType, content } = await this.reports.export(user, key, query);
    response.setHeader('Content-Type', contentType);
    response.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.end(content);
  }

  @Get(':key')
  @RequirePermission('report', 'view')
  run(@CurrentUser() user: RequestUser, @Param('key') key: string, @Query() query: RunReportDto) {
    return this.reports.run(user, key, query);
  }
}

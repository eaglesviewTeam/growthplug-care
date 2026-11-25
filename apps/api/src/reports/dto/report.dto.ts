import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { REPORT_EXPORT_FORMATS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** The filters shared by running and exporting a report. */
export class ReportFilterDto {
  @IsUUID() @IsOptional() readonly regionId?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly ownerId?: string;
  @IsString() @IsOptional() @MaxLength(120) readonly category?: string;
  @IsString() @IsOptional() @MaxLength(40) readonly status?: string;
  @Matches(DATE_ONLY, { message: 'startDate must look like 2026-01-31.' }) @IsOptional() readonly startDate?: string;
  @Matches(DATE_ONLY, { message: 'endDate must look like 2026-01-31.' }) @IsOptional() readonly endDate?: string;
}

/** Running a report on screen: the filters plus a page. Dates are date-only so the range is unambiguous. */
export class RunReportDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly regionId?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly ownerId?: string;
  @IsString() @IsOptional() @MaxLength(120) readonly category?: string;
}

export class ExportReportDto extends ReportFilterDto {
  @IsIn(REPORT_EXPORT_FORMATS as unknown as string[]) readonly format: string;
}

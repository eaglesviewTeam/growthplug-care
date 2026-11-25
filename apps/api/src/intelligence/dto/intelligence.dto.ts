import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDefined, IsDateString, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';
import { IMPROVEMENT_PLAN_INPUTS, MANAGEMENT_REPORT_KEYS, MANAGEMENT_REPORT_PERIODS, REGULATORY_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { REGULATORY_IMPORT_MAX_CHARACTERS } from '../constants/intelligence.constants';

export class ListClassificationsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class AcceptClassificationDto {
  @IsString() @IsOptional() @MaxLength(80) category?: string;
  @IsString() @IsOptional() @MinLength(2) @MaxLength(160) title?: string;
  @IsBoolean() @IsOptional() linkRequirement?: boolean;
}

export class SaveRegulatoryUpdateDto {
  @IsString() @MinLength(3) @MaxLength(200) title: string;
  @IsString() @MinLength(2) @MaxLength(160) source: string;
  @IsString() @IsOptional() @MaxLength(500) sourceUrl?: string;
  @IsString() @MinLength(3) @MaxLength(2000) summary: string;
  @IsString() @IsOptional() @MaxLength(50_000) body?: string;
  @IsDateString() @IsOptional() publishedAt?: string;
  @IsDateString() @IsOptional() effectiveDate?: string;
}

export class UpdateRegulatoryUpdateDto {
  @IsString() @IsOptional() @MinLength(3) @MaxLength(200) title?: string;
  @IsString() @IsOptional() @MinLength(2) @MaxLength(160) source?: string;
  @IsString() @IsOptional() @MaxLength(500) sourceUrl?: string;
  @IsString() @IsOptional() @MinLength(3) @MaxLength(2000) summary?: string;
  @IsString() @IsOptional() @MaxLength(50_000) body?: string;
  @IsDateString() @IsOptional() publishedAt?: string;
  @IsDateString() @IsOptional() effectiveDate?: string;
}

export class ImportRegulatoryDto {
  @IsIn(['json', 'csv']) format: 'json' | 'csv';
  @IsString() @MinLength(2) @MaxLength(REGULATORY_IMPORT_MAX_CHARACTERS) content: string;
}

export class SetRegulatoryStatusDto {
  @IsIn(REGULATORY_STATUSES as unknown as string[]) status: string;
  @IsString() @IsOptional() @MaxLength(1000) comments?: string;
}

export class RaiseRegulatoryActionsDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(15) @IsUUID('all', { each: true }) requirementIds: string[];
}

export class ListRegulatoryDto extends PaginationOptionsDto {
  @IsString() @IsOptional() readonly effectiveSoon?: string;
}

export class GeneratePlanDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsString() @IsOptional() @MinLength(3) @MaxLength(160) title?: string;
  @IsArray() @ArrayMinSize(1) @IsIn(IMPROVEMENT_PLAN_INPUTS as unknown as string[], { each: true }) inputs: string[];
}

export class ListPlansDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class UpdatePlanDto {
  @IsString() @IsOptional() @MinLength(3) @MaxLength(160) title?: string;
  @IsString() @IsOptional() @MaxLength(1000) scope?: string;
  @IsDateString() @IsOptional() targetDate?: string;
  @IsObject() @IsOptional() content?: Record<string, unknown>;
}

export class CreatePlanActionsDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(15) @Type(() => Number) @IsInt({ each: true }) @Min(0, { each: true }) @Max(14, { each: true }) stepIndexes: number[];
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() ownerId?: string;
}

export class DraftReportDto {
  @IsIn(MANAGEMENT_REPORT_KEYS as unknown as string[]) reportKey: string;
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsIn(MANAGEMENT_REPORT_PERIODS as unknown as string[]) period: string;
}

class PdfFigureDto {
  @IsString() @MaxLength(200) label: string;
  @IsDefined() value: number | string;
  @IsString() @IsOptional() @MaxLength(300) link?: string;
}

class PdfSectionDto {
  @IsString() @MaxLength(200) heading: string;
  @IsString() @MaxLength(4000) body: string;
  @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => PdfFigureDto) figures: PdfFigureDto[];
}

class PdfReferenceDto {
  @IsString() @MaxLength(200) label: string;
  @IsString() @MaxLength(300) link: string;
}

export class RenderReportPdfDto {
  @IsString() @MaxLength(200) title: string;
  @IsString() @MaxLength(200) scopeLabel: string;
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => PdfSectionDto) sections: PdfSectionDto[];
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => PdfReferenceDto) references: PdfReferenceDto[];
}

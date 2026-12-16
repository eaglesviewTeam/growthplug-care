import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { CQC_DOMAIN_VALUES } from '../constants/enums.constant';

/** Lengths here are generous on purpose: framework wording is the organisation's own and should not be cut short. */
const LONG_TEXT = 20000;

export class FrameworkDto {
  @IsString() @MinLength(2) @MaxLength(160) name: string;
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) description?: string;
  @IsIn(['STATEMENT', 'KLOE']) @IsOptional() itemKind?: string;
  /** What one item is called, such as "Standard" or "Quality statement". */
  @IsString() @IsOptional() @MinLength(2) @MaxLength(60) itemLabel?: string;
}

export class UpdateFrameworkDto {
  @IsString() @IsOptional() @MinLength(2) @MaxLength(160) name?: string;
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) description?: string;
  @IsString() @IsOptional() @MinLength(2) @MaxLength(60) itemLabel?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
  /** Sent as false once an administrator has checked the wording. */
  @IsBoolean() @IsOptional() isSample?: boolean;
}

export class FrameworkQuestionDto {
  @IsString() @MinLength(1) @MaxLength(5000) text: string;
  @IsNumber() @Min(0) @Max(100) @IsOptional() yesPoints?: number | null;
  @IsNumber() @Min(0) @Max(100) @IsOptional() noPoints?: number | null;
  @IsNumber() @Min(0) @Max(100) @IsOptional() evidencePoints?: number | null;
  @IsString() @IsOptional() @MaxLength(5000) evidenceRequirement?: string | null;
}

/** The wording and assessment content shared by quality statements and KLOEs. */
class FrameworkContentDto {
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) description?: string;
  @IsArray() @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => FrameworkQuestionDto) @IsOptional() assessmentQuestions?: FrameworkQuestionDto[];
  /** One outcome per line. */
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) expectedOutcomes?: string;
  /** One piece of evidence per line. */
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) evidenceRequirements?: string;
  @IsArray() @ArrayMaxSize(60) @ArrayUnique() @IsUUID(undefined, { each: true }) @IsOptional() regulationIds?: string[];
  @IsInt() @Min(0) @Max(100000) @IsOptional() sortOrder?: number;
  /** Every domain the item counts towards. The first is its main domain. */
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() domains?: string[];
  @IsArray() @ArrayMaxSize(40) @IsString({ each: true }) @MaxLength(80, { each: true }) @IsOptional() breachIndicators?: string[];
}

export class QualityStatementDto extends FrameworkContentDto {
  @IsUUID() frameworkId: string;
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() domain?: string;
  @IsString() @MinLength(1) @MaxLength(200) reference: string;
  @IsString() @MinLength(2) @MaxLength(5000) title: string;
  /** New items start as drafts and are not used in inspections until published. */
  @IsIn(['DRAFT', 'PUBLISHED']) @IsOptional() status?: string;
}

export class UpdateQualityStatementDto extends FrameworkContentDto {
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() domain?: string;
  @IsString() @IsOptional() @MinLength(1) @MaxLength(200) reference?: string;
  @IsString() @IsOptional() @MinLength(2) @MaxLength(5000) title?: string;
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED']) @IsOptional() status?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class KloeDto extends FrameworkContentDto {
  @IsUUID() frameworkId: string;
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() domain?: string;
  @IsString() @MinLength(1) @MaxLength(200) reference: string;
  @IsString() @MinLength(2) @MaxLength(5000) question: string;
  @IsIn(['DRAFT', 'PUBLISHED']) @IsOptional() status?: string;
}

export class UpdateKloeDto extends FrameworkContentDto {
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() domain?: string;
  @IsString() @IsOptional() @MinLength(1) @MaxLength(200) reference?: string;
  @IsString() @IsOptional() @MinLength(2) @MaxLength(5000) question?: string;
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED']) @IsOptional() status?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class FrameworkBulkRowDto {
  @IsString() @MinLength(1) @MaxLength(200) reference: string;
  @IsString() @MinLength(2) @MaxLength(5000) heading: string;
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) domains: string[];
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) description?: string;
  @IsArray() @ArrayMaxSize(200) @IsString({ each: true }) @MaxLength(5000, { each: true }) @IsOptional() questions?: string[];
  @IsArray() @ArrayMaxSize(200) @IsString({ each: true }) @MaxLength(5000, { each: true }) @IsOptional() expectedOutcomes?: string[];
  @IsArray() @ArrayMaxSize(200) @IsString({ each: true }) @MaxLength(5000, { each: true }) @IsOptional() evidenceRequirements?: string[];
  @IsArray() @ArrayMaxSize(40) @IsString({ each: true }) @MaxLength(80, { each: true }) @IsOptional() breachIndicators?: string[];
}

/** Adds many items at once. Rows whose reference already exists are updated when `updateExisting` is set, otherwise skipped. */
export class FrameworkBulkDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => FrameworkBulkRowDto) rows: FrameworkBulkRowDto[];
  @IsBoolean() @IsOptional() updateExisting?: boolean;
  @IsBoolean() @IsOptional() publish?: boolean;
}

export class ReorderItemsDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(1000) @ArrayUnique() @IsUUID(undefined, { each: true }) ids: string[];
}

export class RegulationDto {
  @IsString() @MinLength(1) @MaxLength(200) reference: string;
  @IsString() @MinLength(2) @MaxLength(1000) title: string;
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) description?: string;
  @IsArray() @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() domains?: string[];
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) expectedEvidence?: string;
}

export class UpdateRegulationDto {
  @IsString() @IsOptional() @MinLength(1) @MaxLength(200) reference?: string;
  @IsString() @IsOptional() @MinLength(2) @MaxLength(1000) title?: string;
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) description?: string;
  @IsArray() @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() domains?: string[];
  @IsString() @IsOptional() @MaxLength(LONG_TEXT) expectedEvidence?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class RevertVersionDto {
  @Type(() => Number) @IsInt() @Min(1) version: number;
}

export class FrameworkItemsQueryDto {
  @IsUUID() @IsOptional() readonly frameworkId?: string;
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() readonly domain?: string;
}

export class PerformanceQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly regionId?: string;
}

import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CQC_DOMAIN_VALUES } from '../constants/enums.constant';

export class FrameworkDto {
  @IsString() @MinLength(2) @MaxLength(160) name: string;
  @IsString() @IsOptional() @MaxLength(1000) description?: string;
}

export class UpdateFrameworkDto {
  @IsString() @IsOptional() @MinLength(2) @MaxLength(160) name?: string;
  @IsString() @IsOptional() @MaxLength(1000) description?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
  /** Sent as false once an administrator has checked the wording. */
  @IsBoolean() @IsOptional() isSample?: boolean;
}

/** The wording and assessment content shared by quality statements and KLOEs. */
class FrameworkContentDto {
  @IsString() @IsOptional() @MaxLength(2000) description?: string;
  @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(500, { each: true }) @IsOptional() assessmentQuestions?: string[];
  @IsString() @IsOptional() @MaxLength(2000) expectedOutcomes?: string;
  @IsString() @IsOptional() @MaxLength(2000) evidenceRequirements?: string;
  @IsArray() @ArrayMaxSize(30) @ArrayUnique() @IsUUID(undefined, { each: true }) @IsOptional() regulationIds?: string[];
  @IsInt() @Min(0) @Max(10000) @IsOptional() sortOrder?: number;
}

export class QualityStatementDto extends FrameworkContentDto {
  @IsUUID() frameworkId: string;
  @IsIn(CQC_DOMAIN_VALUES) domain: string;
  @IsString() @MinLength(1) @MaxLength(40) reference: string;
  @IsString() @MinLength(3) @MaxLength(200) title: string;
  /** New items start as drafts and are not used in assessments until published. */
  @IsIn(['DRAFT', 'PUBLISHED']) @IsOptional() status?: string;
}

export class UpdateQualityStatementDto extends FrameworkContentDto {
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() domain?: string;
  @IsString() @IsOptional() @MinLength(1) @MaxLength(40) reference?: string;
  @IsString() @IsOptional() @MinLength(3) @MaxLength(200) title?: string;
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED']) @IsOptional() status?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class KloeDto extends FrameworkContentDto {
  @IsUUID() frameworkId: string;
  @IsIn(CQC_DOMAIN_VALUES) domain: string;
  @IsString() @MinLength(1) @MaxLength(40) reference: string;
  @IsString() @MinLength(3) @MaxLength(600) question: string;
  @IsIn(['DRAFT', 'PUBLISHED']) @IsOptional() status?: string;
}

export class UpdateKloeDto extends FrameworkContentDto {
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() domain?: string;
  @IsString() @IsOptional() @MinLength(1) @MaxLength(40) reference?: string;
  @IsString() @IsOptional() @MinLength(3) @MaxLength(600) question?: string;
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED']) @IsOptional() status?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class RegulationDto {
  @IsString() @MinLength(1) @MaxLength(80) reference: string;
  @IsString() @MinLength(3) @MaxLength(200) title: string;
  @IsString() @IsOptional() @MaxLength(4000) description?: string;
  @IsArray() @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() domains?: string[];
  @IsString() @IsOptional() @MaxLength(2000) expectedEvidence?: string;
}

export class UpdateRegulationDto {
  @IsString() @IsOptional() @MinLength(1) @MaxLength(80) reference?: string;
  @IsString() @IsOptional() @MinLength(3) @MaxLength(200) title?: string;
  @IsString() @IsOptional() @MaxLength(4000) description?: string;
  @IsArray() @ArrayUnique() @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() domains?: string[];
  @IsString() @IsOptional() @MaxLength(2000) expectedEvidence?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class FrameworkItemsQueryDto {
  @IsUUID() @IsOptional() readonly frameworkId?: string;
  @IsIn(CQC_DOMAIN_VALUES) @IsOptional() readonly domain?: string;
}

export class PerformanceQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly regionId?: string;
}

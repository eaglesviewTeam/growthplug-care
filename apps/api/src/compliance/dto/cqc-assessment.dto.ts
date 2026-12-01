import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CQC_ASSESSMENT_STATUSES, CQC_ASSESSMENT_TYPES, CQC_FRAMEWORK_KINDS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { CQC_DOMAIN_VALUES, CQC_RATING_VALUES } from '../constants/enums.constant';

export class StartAssessmentDto {
  @IsString() @MinLength(3) @MaxLength(160) name: string;
  @IsUUID() careHomeId: string;
  @IsUUID() frameworkId: string;
  @IsIn(CQC_FRAMEWORK_KINDS as unknown as string[]) frameworkKind: string;
  /** All five when left out. */
  @IsArray() @ArrayUnique() @ArrayMinSize(1) @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() domains?: string[];
  @IsDateString() periodStart: string;
  @IsDateString() periodEnd: string;
  @IsUUID() leadId: string;
  @IsIn(CQC_ASSESSMENT_TYPES as unknown as string[]) type: string;
}

export class RespondDto {
  @IsIn(CQC_RATING_VALUES) @IsOptional() rating?: string;
  @IsString() @IsOptional() @MaxLength(3000) comments?: string;
  @IsBoolean() @IsOptional() insufficientEvidence?: boolean;
}

export class DecideAssessmentDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class AssessmentQueryDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(CQC_ASSESSMENT_STATUSES as unknown as string[]) @IsOptional() readonly assessmentStatus?: string;
}

class CriteriaDto {
  @IsNumber() @Min(1) @Max(4) outstandingMinScore: number;
  @IsNumber() @Min(1) @Max(4) goodMinScore: number;
  @IsNumber() @Min(1) @Max(4) requiresImprovementMinScore: number;
}
class AggregationDto {
  @IsIn(['AVERAGE', 'LOWEST']) domainMethod: string;
  @IsIn(['AVERAGE', 'LOWEST']) overallMethod: string;
}
class RiskDto {
  @IsIn(CQC_RATING_VALUES) criticalConcernCap: string;
  @IsIn(CQC_RATING_VALUES) highConcernCap: string;
}
class EvidenceRulesDto {
  @IsNumber() @Min(0) @Max(100) minimumCoveragePercent: number;
  @IsIn(['INSUFFICIENT_EVIDENCE', 'CAP_AT_GOOD']) belowMinimum: string;
}
class OverrideDto {
  @IsBoolean() manualReviewWhenInsufficient: boolean;
  @IsBoolean() manualReviewWhenInadequate: boolean;
  @IsBoolean() manualReviewWhenCapped: boolean;
}

export class RatingRulesDto {
  @IsObject() @ValidateNested() @Type(() => CriteriaDto) criteria: CriteriaDto;
  @IsObject() @ValidateNested() @Type(() => AggregationDto) aggregation: AggregationDto;
  @IsObject() @ValidateNested() @Type(() => RiskDto) risk: RiskDto;
  @IsObject() @ValidateNested() @Type(() => EvidenceRulesDto) evidence: EvidenceRulesDto;
  @IsObject() @ValidateNested() @Type(() => OverrideDto) override: OverrideDto;
}

export class CreateMethodologyDto {
  @IsString() @MinLength(3) @MaxLength(120) name: string;
  @IsString() @IsOptional() @MaxLength(1000) notes?: string;
  @IsObject() @ValidateNested() @Type(() => RatingRulesDto) rules: RatingRulesDto;
}

export class UpdateMethodologyDto {
  @IsString() @IsOptional() @MinLength(3) @MaxLength(120) name?: string;
  @IsString() @IsOptional() @MaxLength(1000) notes?: string;
  @IsObject() @IsOptional() @ValidateNested() @Type(() => RatingRulesDto) rules?: RatingRulesDto;
}

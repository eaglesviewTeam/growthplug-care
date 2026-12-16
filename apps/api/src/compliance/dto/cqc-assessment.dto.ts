import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CQC_ASSESSMENT_STATUSES, INSPECTION_CATEGORIES, QUESTION_ANSWERS, RECURRENCE_FREQUENCIES, SELECTABLE_ASSESSMENT_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { CQC_DOMAIN_VALUES, CQC_RATING_VALUES } from '../constants/enums.constant';

class RecurrenceDto {
  @IsIn(RECURRENCE_FREQUENCIES as unknown as string[]) frequency: string;
  @IsInt() @Min(1) @Max(12) interval: number;
  /** How many inspections to make in all, including the first. */
  @IsInt() @Min(2) @Max(24) occurrences: number;
}

/** Sets up an inspection: what it covers, who does it and, for a periodic one, how often it repeats. */
export class StartAssessmentDto {
  @IsString() @MinLength(3) @MaxLength(160) name: string;
  @IsUUID() careHomeId: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(10) @ArrayUnique() @IsUUID(undefined, { each: true }) frameworkIds: string[];
  /** The items under "Assess against". Left out, every published item of the chosen frameworks is used. */
  @IsArray() @ArrayMaxSize(500) @ArrayUnique() @IsUUID(undefined, { each: true }) @IsOptional() itemIds?: string[];
  /** All five when left out. */
  @IsArray() @ArrayUnique() @ArrayMinSize(1) @IsIn(CQC_DOMAIN_VALUES, { each: true }) @IsOptional() domains?: string[];
  @IsDateString() periodStart: string;
  @IsDateString() periodEnd: string;
  @IsIn(SELECTABLE_ASSESSMENT_TYPES as unknown as string[]) type: string;
  @IsIn(INSPECTION_CATEGORIES as unknown as string[]) category: string;
  @IsUUID() leadId: string;
  @IsArray() @ArrayMaxSize(20) @ArrayUnique() @IsUUID(undefined, { each: true }) @IsOptional() memberIds?: string[];
  @IsUUID() @IsOptional() reviewerId?: string;
  @IsUUID() @IsOptional() approverId?: string;
  /** Required for a follow-up: the improvement action that prompted it. */
  @IsUUID() @IsOptional() relatedActionId?: string;
  @IsUUID() @IsOptional() connectedAssessmentId?: string;
  /** An official inspection this one follows, when the last visit was by the regulator rather than a mock. */
  @IsUUID() @IsOptional() connectedOutcomeId?: string;
  @IsObject() @IsOptional() @ValidateNested() @Type(() => RecurrenceDto) recurrence?: RecurrenceDto;
  @IsString() @IsOptional() @MaxLength(200) externalBody?: string;
}

export class AnswerQuestionDto {
  @IsInt() @Min(0) @Max(500) questionIndex: number;
  /** Null clears the answer. */
  @ValidateIf((dto: AnswerQuestionDto) => dto.answer !== null) @IsIn(QUESTION_ANSWERS as unknown as string[]) @IsOptional() answer?: string | null;
  @IsString() @IsOptional() @MaxLength(5000) comment?: string;
}

/** A change to one item: an answer to one of its questions, its comments, or a person's own rating in place of the calculated one. */
export class RespondDto {
  @IsObject() @IsOptional() @ValidateNested() @Type(() => AnswerQuestionDto) question?: AnswerQuestionDto;
  @IsString() @IsOptional() @MaxLength(5000) comments?: string;
  @IsIn(CQC_RATING_VALUES) @IsOptional() overrideRating?: string;
  @IsString() @IsOptional() @MaxLength(2000) overrideReason?: string;
  @IsBoolean() @IsOptional() clearOverride?: boolean;
}

export class LinkAnswerEvidenceDto {
  @IsUUID() evidenceId: string;
}

export class DecideAssessmentDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class RaiseItemActionDto {
  @IsString() @IsOptional() @MaxLength(200) title?: string;
}

export class AssessmentQueryDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(CQC_ASSESSMENT_STATUSES as unknown as string[]) @IsOptional() readonly assessmentStatus?: string;
  /** MOCK for the home's own and cross-home inspections, EXTERNAL for outside ones. */
  @IsIn(['MOCK', 'EXTERNAL']) @IsOptional() readonly group?: string;
  @IsIn(['ONE_OFF_TRIAL', 'PERIODIC', 'FOLLOW_UP', 'INITIAL']) @IsOptional() readonly assessmentType?: string;
}

export class AssessableItemsQueryDto {
  @IsString() @MaxLength(400) frameworkIds: string;
}

export class AnswerLinkDto {
  @IsString() @MinLength(2) @MaxLength(160) title: string;
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true }) @MaxLength(2000) url: string;
}

export class InspectionOutcomeDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(2) @MaxLength(120) inspectorBody: string;
  @IsDateString() inspectedAt: string;
  @IsDateString() @IsOptional() publishedAt?: string;
  @IsIn(CQC_RATING_VALUES) overallRating: string;
  @IsObject() @IsOptional() domainRatings?: Record<string, string>;
  @IsString() @IsOptional() @MaxLength(5000) summary?: string;
  @IsString() @IsOptional() @MaxLength(500) reportUrl?: string;
}

/** An edit to a recorded outcome. The care home never changes; record a new outcome for another home. */
export class UpdateInspectionOutcomeDto {
  @IsString() @MinLength(2) @MaxLength(120) @IsOptional() inspectorBody?: string;
  @IsDateString() @IsOptional() inspectedAt?: string;
  @IsDateString() @IsOptional() publishedAt?: string;
  @IsIn(CQC_RATING_VALUES) @IsOptional() overallRating?: string;
  @IsObject() @IsOptional() domainRatings?: Record<string, string>;
  @IsString() @IsOptional() @MaxLength(5000) summary?: string;
  @IsString() @IsOptional() @MaxLength(500) reportUrl?: string;
}

export class InspectionOutcomeQueryDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  /** Archived outcomes are left out unless this is "true". */
  @IsIn(['true', 'false']) @IsOptional() readonly archived?: string;
}

class ScoringDto {
  @IsNumber() @Min(0) @Max(100) defaultYesPoints: number;
  @IsNumber() @Min(0) @Max(100) defaultNoPoints: number;
  @IsNumber() @Min(0) @Max(100) defaultEvidencePoints: number;
  @IsNumber() @Min(0) @Max(100) outstandingAbovePercent: number;
  @IsNumber() @Min(0) @Max(100) goodFromPercent: number;
  @IsNumber() @Min(0) @Max(100) requiresImprovementFromPercent: number;
  @IsBoolean() requireEvidenceForYes: boolean;
  @IsBoolean() allowOverride: boolean;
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
class OverrideDto {
  @IsBoolean() manualReviewWhenInadequate: boolean;
  @IsBoolean() manualReviewWhenCapped: boolean;
  @IsBoolean() manualReviewWhenOverridden: boolean;
}

export class RatingRulesDto {
  @IsObject() @ValidateNested() @Type(() => ScoringDto) scoring: ScoringDto;
  @IsObject() @ValidateNested() @Type(() => CriteriaDto) criteria: CriteriaDto;
  @IsObject() @ValidateNested() @Type(() => AggregationDto) aggregation: AggregationDto;
  @IsObject() @ValidateNested() @Type(() => RiskDto) risk: RiskDto;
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

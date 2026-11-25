import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBooleanString,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CONTROL_EFFECTIVENESS_LEVELS, RISK_BASES, RISK_CATEGORIES, RISK_LEVELS, RISK_STATUSES, RISK_STATUS_TARGETS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class CreateRiskDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsIn(RISK_CATEGORIES as unknown as string[]) category: string;
  @IsString() @MinLength(3) @MaxLength(4000) description: string;
  @IsUUID() ownerId: string;
  @IsDateString() @IsOptional() identifiedAt?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(7) likelihood: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(7) impact: number;
  @IsString() @IsOptional() @MaxLength(4000) existingControls?: string;
  @IsIn(CONTROL_EFFECTIVENESS_LEVELS as unknown as string[]) @IsOptional() controlEffectiveness?: string;
  @IsString() @IsOptional() @MaxLength(4000) mitigationPlan?: string;
  @IsUUID() @IsOptional() actionOwnerId?: string;
  /** Left out, the review date follows from the residual band. */
  @IsDateString() @IsOptional() reviewDate?: string;
}

export class UpdateRiskDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsIn(RISK_CATEGORIES as unknown as string[]) @IsOptional() category?: string;
  @IsString() @MinLength(3) @MaxLength(4000) @IsOptional() description?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(7) @IsOptional() likelihood?: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(7) @IsOptional() impact?: number;
  @IsString() @IsOptional() @MaxLength(4000) existingControls?: string;
  @IsIn(CONTROL_EFFECTIVENESS_LEVELS as unknown as string[]) @IsOptional() controlEffectiveness?: string;
  @IsString() @IsOptional() @MaxLength(4000) mitigationPlan?: string;
  @IsUUID() @IsOptional() actionOwnerId?: string | null;
  @IsDateString() @IsOptional() reviewDate?: string;
}

export class MarkReviewedDto {
  /** Days until the next review; left out, the interval for the residual band applies. */
  @Type(() => Number) @IsInt() @Min(1) @Max(730) @IsOptional() nextReviewInDays?: number;
  @IsString() @IsOptional() @MaxLength(2000) comment?: string;
}

export class ChangeRiskStatusDto {
  @IsIn(RISK_STATUS_TARGETS as unknown as string[]) status: string;
  /** Required to accept, close or reopen; optional otherwise. */
  @IsString() @IsOptional() @MaxLength(2000) comment?: string;
}

export class ListRisksDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly ownerId?: string;
  @IsIn(RISK_CATEGORIES as unknown as string[]) @IsOptional() readonly category?: string;
  @IsIn(RISK_LEVELS as unknown as string[]) @IsOptional() readonly band?: string;
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsBooleanString() @IsOptional() readonly reviewOverdue?: string;
  /** A heat-map cell: both are needed, with the basis it was drawn on. */
  @Type(() => Number) @IsInt() @Min(1) @Max(7) @IsOptional() readonly cellLikelihood?: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(7) @IsOptional() readonly cellImpact?: number;
  @IsIn(RISK_BASES as unknown as string[]) @IsOptional() readonly basis?: string;
}

export class HeatMapQueryDto {
  @IsIn(RISK_BASES as unknown as string[]) @IsOptional() readonly basis?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(RISK_CATEGORIES as unknown as string[]) @IsOptional() readonly category?: string;
  /** Closed risks are left out unless this is a specific status. */
  @IsIn(RISK_STATUSES as unknown as string[]) @IsOptional() readonly status?: string;
}

export class BandThresholdsDto {
  @Type(() => Number) @IsInt() low: number;
  @Type(() => Number) @IsInt() medium: number;
  @Type(() => Number) @IsInt() high: number;
}

export class ControlReductionsDto {
  @Type(() => Number) @IsNumber() NONE: number;
  @Type(() => Number) @IsNumber() WEAK: number;
  @Type(() => Number) @IsNumber() PARTIAL: number;
  @Type(() => Number) @IsNumber() STRONG: number;
}

export class SaveScoringModelDto {
  @IsArray() @ArrayMaxSize(7) @IsString({ each: true }) likelihoodLabels: string[];
  @IsArray() @ArrayMaxSize(7) @IsString({ each: true }) impactLabels: string[];
  @ValidateNested() @Type(() => BandThresholdsDto) bandThresholds: BandThresholdsDto;
  @ValidateNested() @Type(() => ControlReductionsDto) controlReductions: ControlReductionsDto;
}

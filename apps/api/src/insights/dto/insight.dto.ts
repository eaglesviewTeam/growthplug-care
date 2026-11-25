import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { BENCHMARK_METRICS, INSIGHT_KINDS, RISK_LEVELS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class ListInsightsDto extends PaginationOptionsDto {
  @IsIn(INSIGHT_KINDS as unknown as string[]) @IsOptional() readonly kind?: string;
  @IsIn(RISK_LEVELS as unknown as string[]) @IsOptional() readonly severity?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class BenchmarkQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(BENCHMARK_METRICS as unknown as string[]) @IsOptional() readonly metric?: string;
  /** A month as YYYY-MM. Left out, the latest snapshot is used. */
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/) @IsOptional() readonly period?: string;
}

export class DismissInsightDto {
  @IsString() @MinLength(3) @MaxLength(1000) reason: string;
}

export class ConvertToActionDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsString() @MaxLength(4000) @IsOptional() description?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsString() @IsOptional() dueDate?: string;
}

export class AcceptRiskDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsString() @MaxLength(4000) @IsOptional() description?: string;
  @IsString() @IsOptional() category?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(7) @IsOptional() likelihood?: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(7) @IsOptional() impact?: number;
  /** Who owns the risk. Left out, it is the person accepting it. */
  @IsUUID() @IsOptional() ownerId?: string;
}

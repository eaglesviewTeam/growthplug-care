import { ArrayMaxSize, IsArray, IsBoolean, IsBooleanString, IsIn, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';
import { RISK_LEVELS } from '@growthplug-care/shared-types';

export class CreateIncidentCategoryDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  @IsString() @IsOptional() @MaxLength(300) description?: string;
}

export class UpdateIncidentCategoryDto {
  @IsString() @MinLength(2) @MaxLength(80) @IsOptional() name?: string;
  @IsString() @IsOptional() @MaxLength(300) description?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
  @IsInt() @Min(0) @IsOptional() sortOrder?: number;
}

export class ListIncidentCategoriesDto {
  @IsBooleanString() @IsOptional() includeInactive?: string;
}

export class SaveEscalationRuleDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;
  @IsIn(RISK_LEVELS as unknown as string[]) minimumSeverity: string;
  @IsUUID() @IsOptional() categoryId?: string | null;
  @IsBoolean() @IsOptional() notifyHomeManager?: boolean;
  @IsArray() @ArrayMaxSize(20) @IsUUID(undefined, { each: true }) @IsOptional() notifyUserIds?: string[];
  @IsBoolean() @IsOptional() requireExternalReview?: boolean;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

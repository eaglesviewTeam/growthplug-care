import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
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
import { ALLERGENS, DIETARY_TAGS, FLUID_LEVELS, KITCHEN_CHECK_TYPES, MEAL_TYPES, TEXTURE_LEVELS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { MAX_CYCLE_WEEKS, MAX_MENU_ITEMS } from '../constants/catering.constants';

const allergens = ALLERGENS as unknown as string[];
const tags = DIETARY_TAGS as unknown as string[];
const meals = MEAL_TYPES as unknown as string[];
const textures = TEXTURE_LEVELS as unknown as string[];
const fluids = FLUID_LEVELS as unknown as string[];
const checkTypes = KITCHEN_CHECK_TYPES as unknown as string[];

export class ListDietaryDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(allergens) @IsOptional() readonly allergen?: string;
  @IsBooleanString() @IsOptional() readonly specialOnly?: string;
  @IsBooleanString() @IsOptional() readonly missingProfile?: string;
}

/** PUT replaces the whole profile, so a field left out is cleared. */
export class SaveDietaryProfileDto {
  @IsString() @IsOptional() @MaxLength(60) dietType?: string;
  @IsIn(textures) @IsOptional() textureLevel?: string;
  @IsIn(fluids) @IsOptional() fluidLevel?: string;
  /** Values from the 14 allergens, or free text for anything else. */
  @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(60, { each: true }) @IsOptional() allergens?: string[];
  @IsString() @IsOptional() @MaxLength(1000) likes?: string;
  @IsString() @IsOptional() @MaxLength(1000) dislikes?: string;
  @IsString() @IsOptional() @MaxLength(1000) supportNeeded?: string;
  @IsBoolean() @IsOptional() isVegetarian?: boolean;
  @IsBoolean() @IsOptional() isHalal?: boolean;
  @IsString() @IsOptional() @MaxLength(1000) notes?: string;
}

export class ScheduleQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsDateString() @IsOptional() readonly date?: string;
}

export class ListMenusDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class CreateMenuDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;
  /** Leave out for a menu that applies to every home. */
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsDateString() startDate: string;
  @IsDateString() @IsOptional() endDate?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_CYCLE_WEEKS) @IsOptional() cycleWeeks?: number;
}

export class UpdateMenuDto {
  @IsString() @MinLength(2) @MaxLength(120) @IsOptional() name?: string;
  @IsDateString() @IsOptional() startDate?: string;
  @IsDateString() @IsOptional() endDate?: string;
  @IsBoolean() @IsOptional() clearEndDate?: boolean;
  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_CYCLE_WEEKS) @IsOptional() cycleWeeks?: number;
}

export class MenuItemDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_CYCLE_WEEKS) weekNumber: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(7) dayOfWeek: number;
  @IsIn(meals) mealType: string;
  @IsString() @MinLength(2) @MaxLength(120) name: string;
  @IsString() @IsOptional() @MaxLength(500) description?: string;
  @IsArray() @ArrayMaxSize(14) @IsIn(allergens, { each: true }) @IsOptional() allergens?: string[];
  @IsArray() @ArrayMaxSize(10) @IsIn(tags, { each: true }) @IsOptional() dietaryTags?: string[];
}

/** The full set of dishes for a draft menu; it replaces whatever was there. */
export class SaveMenuItemsDto {
  @IsArray() @ArrayMaxSize(MAX_MENU_ITEMS) @ValidateNested({ each: true }) @Type(() => MenuItemDto) items: MenuItemDto[];
}

export class ListKitchenChecksDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(checkTypes) @IsOptional() readonly checkType?: string;
  @IsBooleanString() @IsOptional() readonly passed?: string;
  @IsBooleanString() @IsOptional() readonly today?: string;
}

export class RecordKitchenCheckDto {
  @IsUUID() careHomeId: string;
  @IsIn(checkTypes) checkType: string;
  @IsString() @IsOptional() @MaxLength(120) equipment?: string;
  @IsDateString() @IsOptional() recordedAt?: string;
  @Type(() => Number) @IsNumber() @Min(-60) @Max(300) @IsOptional() valueNumber?: number;
  /** Only used for checks that are not read from a thermometer. */
  @IsBoolean() @IsOptional() passed?: boolean;
  @IsString() @IsOptional() @MaxLength(1000) notes?: string;
  @IsString() @IsOptional() @MaxLength(1000) correctiveAction?: string;
}

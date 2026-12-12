import { ArrayMaxSize, ArrayUnique, IsArray, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import { ROTA_SHIFT_TYPES, type RotaShiftType } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const types = ROTA_SHIFT_TYPES as unknown as string[];

export class ShiftDetailsDto {
  @IsUUID() @IsOptional() departmentId?: string;
  @Matches(CLOCK_TIME) startTime: string;
  @Matches(CLOCK_TIME) endTime: string;
  @IsInt() @Min(0) @Max(240) breakMinutes: number;
  @IsIn(types) shiftType: RotaShiftType;
  @IsArray() @IsOptional() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(80, { each: true }) requiredSkills?: string[];
  @IsArray() @IsOptional() @ArrayMaxSize(60) @ArrayUnique() @IsUUID(undefined, { each: true }) residentIds?: string[];
  @IsInt() @Min(1) @Max(50) @IsOptional() staffRequired?: number;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

/** One shift, or the same shift for several people and days. */
export class CreateShiftsDto extends ShiftDetailsDto {
  @IsUUID() careHomeId: string;
  @IsArray() @IsOptional() @ArrayMaxSize(50) @ArrayUnique() @IsUUID(undefined, { each: true }) userIds?: string[];
  @Matches(DATE_ONLY) date: string;
  @Matches(DATE_ONLY) @IsOptional() repeatUntil?: string;
  @IsArray() @IsOptional() @ArrayMaxSize(7) @ArrayUnique() @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true }) weekdays?: number[];
}

export class UpdateShiftDto extends ShiftDetailsDto {
  @Matches(DATE_ONLY) date: string;
  /** Leave out to make the shift unfilled. */
  @IsUUID() @IsOptional() userId?: string;
}

export class AssignShiftDto {
  @IsUUID() userId: string;
}

export class ShiftRangeDto {
  @IsUUID() careHomeId: string;
  @Matches(DATE_ONLY) from: string;
  @Matches(DATE_ONLY) to: string;
}

export class ListShiftsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly userId?: string;
  @IsIn(types) @IsOptional() readonly shiftType?: string;
  @IsDateString() @IsOptional() readonly from?: string;
  @IsDateString() @IsOptional() readonly to?: string;
  @IsIn(['true', 'false']) @IsOptional() readonly unfilled?: string;
}

export class RotaHomeDto {
  @IsUUID() careHomeId: string;
}

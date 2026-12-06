import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CARE_ACTIVITY_OUTCOMES, type CareActivityOutcome } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CareActivityDto {
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(1000) instructions?: string;
  @Matches(CLOCK_TIME, { message: 'Use a time such as 09:30.' }) @IsOptional() dueTime?: string;
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @ArrayMaxSize(7) @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true }) days: number[];
}

export class LogCareActivityDto {
  @IsIn(CARE_ACTIVITY_OUTCOMES as unknown as string[]) outcome: CareActivityOutcome;
  @IsString() @IsOptional() @MaxLength(2000) note?: string;
  @Matches(DATE_ONLY) @IsOptional() date?: string;
}

export class CareDayDto {
  @Matches(DATE_ONLY) @IsOptional() date?: string;
}

export class ListDailyLogDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly residentId?: string;
  @IsIn(CARE_ACTIVITY_OUTCOMES as unknown as string[]) @IsOptional() readonly outcome?: string;
}

export class ListAssignmentsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly userId?: string;
  @IsUUID() @IsOptional() readonly residentId?: string;
}

export class CreateAssignmentsDto {
  @IsUUID() userId: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ArrayUnique() @IsUUID(undefined, { each: true }) residentIds: string[];
  @IsDateString() @IsOptional() startsOn?: string;
  @IsDateString() @IsOptional() endsOn?: string;
}

export class CareHomeQueryDto {
  @IsUUID() careHomeId: string;
}

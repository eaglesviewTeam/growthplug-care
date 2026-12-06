import { IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const SELF_METHODS = ['WEB', 'MOBILE'] as const;
export const MANAGER_ATTENDANCE_ACTIONS = ['CLOCK_IN', 'CLOCK_OUT', 'ABSENT'] as const;

export class ClockDto {
  @IsIn(SELF_METHODS as unknown as string[]) method: (typeof SELF_METHODS)[number];
  @IsNumber() @IsOptional() @Min(-90) @Max(90) latitude?: number;
  @IsNumber() @IsOptional() @Min(-180) @Max(180) longitude?: number;
}

export class ManagerAttendanceDto {
  @IsIn(MANAGER_ATTENDANCE_ACTIONS as unknown as string[]) action: (typeof MANAGER_ATTENDANCE_ACTIONS)[number];
}

export class AttendanceCorrectionDto {
  @IsDateString() clockInAt: string;
  @IsDateString() clockOutAt: string;
  @IsInt() @Min(0) @Max(480) breakMinutes: number;
  @IsString() @MinLength(5) @MaxLength(500) reason: string;
}

export class ListAttendanceDto extends PaginationOptionsDto {
  @IsUUID() careHomeId: string;
  @Matches(DATE_ONLY) date: string;
}

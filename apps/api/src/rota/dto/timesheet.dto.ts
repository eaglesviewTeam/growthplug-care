import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { TIMESHEET_ACTIONS, type TimesheetAction } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const OVERTIME_DECISIONS = ['APPROVE', 'REJECT'] as const;

export class ListTimesheetsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly userId?: string;
  @Matches(DATE_ONLY) @IsOptional() readonly from?: string;
  @Matches(DATE_ONLY) @IsOptional() readonly to?: string;
}

export class SubmitTimesheetDto {
  @IsString() @IsOptional() @MaxLength(1000) note?: string;
}

export class DecideTimesheetsDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ArrayUnique() @IsUUID(undefined, { each: true }) ids: string[];
  @IsIn(TIMESHEET_ACTIONS as unknown as string[]) action: TimesheetAction;
  @IsString() @IsOptional() @MaxLength(1000) comment?: string;
}

export class OvertimeDecisionDto {
  @IsIn(OVERTIME_DECISIONS as unknown as string[]) decision: (typeof OVERTIME_DECISIONS)[number];
  @IsUUID() @IsOptional() categoryId?: string;
  @IsInt() @IsOptional() @Min(1) @Max(1440) minutes?: number;
}

export class ReopenTimesheetDto {
  @IsString() @MinLength(5) @MaxLength(500) reason: string;
}

export class PayrollExportDto {
  @IsUUID() careHomeId: string;
  @Matches(DATE_ONLY) from: string;
  @Matches(DATE_ONLY) to: string;
  @IsBoolean() @IsOptional() includeExported?: boolean;
}

export class OvertimeCategoryDto {
  @IsString() @MinLength(2) @MaxLength(60) name: string;
  @IsNumber() @Min(1) @Max(5) multiplier: number;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class StaffContractDto {
  @IsNumber() @IsOptional() @Min(0) @Max(80) contractedWeeklyHours?: number | null;
  @IsNumber() @IsOptional() @Min(0) @Max(1000) hourlyRate?: number | null;
}

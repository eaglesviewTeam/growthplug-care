import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ABSENCE_TYPES, ROTA_SHIFT_TYPES, SHIFT_REQUEST_KINDS, type AbsenceType, type RotaShiftType, type ShiftRequestKind } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const types = ROTA_SHIFT_TYPES as unknown as string[];
const DECISIONS = ['APPROVE', 'REJECT'] as const;

export class RotaSettingsDto {
  @IsInt() @Min(1) @Max(100) maximumWeeklyHours: number;
  @IsInt() @Min(0) @Max(24) minimumRestHours: number;
  @IsInt() @Min(0) @Max(120) lateGraceMinutes: number;
  @IsInt() @Min(0) @Max(240) overtimeThreshold: number;
  @IsBoolean() paidBreaks: boolean;
  @IsBoolean() geolocationEnabled: boolean;
  @IsNumber() @IsOptional() @Min(-90) @Max(90) latitude?: number | null;
  @IsNumber() @IsOptional() @Min(-180) @Max(180) longitude?: number | null;
  @IsInt() @Min(25) @Max(5000) geofenceMetres: number;
  @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(60, { each: true }) otherAbsenceTypes: string[];
}

export class ShiftTemplateDto {
  @IsString() @MinLength(2) @MaxLength(60) name: string;
  @IsIn(types) shiftType: RotaShiftType;
  @Matches(CLOCK_TIME) startTime: string;
  @Matches(CLOCK_TIME) endTime: string;
  @IsInt() @Min(0) @Max(240) breakMinutes: number;
  @IsArray() @IsOptional() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(80, { each: true }) requiredSkills?: string[];
}

export class StaffingRequirementDto {
  @IsUUID() @IsOptional() departmentId?: string;
  @IsIn(types) shiftType: RotaShiftType;
  @IsInt() @Min(0) @Max(100) minimumStaff: number;
  @IsArray() @IsOptional() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(80, { each: true }) requiredSkills?: string[];
  @IsString() @IsOptional() @MaxLength(1000) rationale?: string;
}

/** The overview covers one home, or every home the person can see when none is chosen. */
export class RotaOverviewQueryDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @Matches(DATE_ONLY) from: string;
  @Matches(DATE_ONLY) to: string;
}

export class RotaHomeRangeDto {
  @IsUUID() careHomeId: string;
  @Matches(DATE_ONLY) from: string;
  @Matches(DATE_ONLY) to: string;
}

export class CreateAbsenceDto {
  @IsUUID() careHomeId: string;
  /** Only for managers recording someone else's absence. */
  @IsUUID() @IsOptional() userId?: string;
  @IsIn(ABSENCE_TYPES as unknown as string[]) type: AbsenceType;
  @IsString() @IsOptional() @MaxLength(60) otherType?: string;
  @Matches(DATE_ONLY) startsOn: string;
  @Matches(DATE_ONLY) endsOn: string;
  @IsString() @IsOptional() @MaxLength(1000) note?: string;
}

export class ListStaffRequestsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly userId?: string;
}

export class DecideStaffRequestDto {
  @IsIn(DECISIONS as unknown as string[]) decision: (typeof DECISIONS)[number];
  @IsString() @IsOptional() @MaxLength(500) note?: string;
  /** For an approved swap: who takes the shift instead of the person suggested. */
  @IsUUID() @IsOptional() userId?: string;
}

export class AvailabilityDto {
  @IsUUID() careHomeId: string;
  @Matches(DATE_ONLY) date: string;
  @IsBoolean() isAvailable: boolean;
  @IsString() @IsOptional() @MaxLength(300) note?: string;
}

export class CreateShiftRequestDto {
  @IsIn(SHIFT_REQUEST_KINDS as unknown as string[]) kind: ShiftRequestKind;
  @IsUUID() @IsOptional() proposedUserId?: string;
  @IsString() @IsOptional() @MaxLength(500) note?: string;
}

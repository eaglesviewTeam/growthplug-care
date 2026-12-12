import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import { DOSE_OUTCOMES, DOSE_REASONS } from '@growthplug-care/shared-types';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class SaveScheduleDto {
  @IsUUID() medicationId: string;
  @IsArray() @ArrayMaxSize(12) @Matches(TIME, { each: true, message: 'Each time must look like 08:00.' }) @IsOptional() times?: string[];
  @IsBoolean() @IsOptional() isAsNeeded?: boolean;
  @IsInt() @Min(0) @Max(1440) @IsOptional() minGapMinutes?: number;
  @IsInt() @Min(1) @Max(24) @IsOptional() maxPerDay?: number;
  @IsBoolean() @IsOptional() requiresWitness?: boolean;
  @IsInt() @Min(0) @Max(240) @IsOptional() beforeMinutes?: number;
  @IsInt() @Min(0) @Max(240) @IsOptional() afterMinutes?: number;
  @IsInt() @Min(30) @Max(1440) @IsOptional() missedAfterMinutes?: number;
  @IsDateString() @IsOptional() startsOn?: string;
  @IsDateString() @IsOptional() endsOn?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class RecordDoseDto {
  @IsUUID() scheduleId: string;
  /** The due time of a scheduled dose. Leave out for an as-needed dose. */
  @IsDateString() @IsOptional() dueAt?: string;
  @IsIn(DOSE_OUTCOMES as unknown as string[]) outcome: string;
  @IsIn(DOSE_REASONS as unknown as string[]) @IsOptional() reason?: string;
  @IsString() @IsOptional() @MaxLength(1000) note?: string;
  @IsString() @IsOptional() @MaxLength(120) doseGiven?: string;
  @IsString() @IsOptional() @MaxLength(500) effect?: string;
  @IsUUID() @IsOptional() witnessUserId?: string;
  /** For a dose that was not written down at the time. Managers only. */
  @IsBoolean() @IsOptional() isLateEntry?: boolean;
  /** The carer has read the as-needed warnings and still gives the dose. */
  @IsBoolean() @IsOptional() acknowledgeWarnings?: boolean;
  @IsString() @IsOptional() @MaxLength(300) deviceInfo?: string;
}

export class CorrectDoseDto extends RecordDoseDto {
  @IsString() @MaxLength(1000) correctionReason: string;
}

export class DueDosesQueryDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() residentId?: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsOptional() date?: string;
}

export class RecordGpReviewDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) reviewedOn: string;
  @IsString() @MaxLength(120) gpName: string;
  @IsString() @IsOptional() @MaxLength(1000) note?: string;
}

export class ChartQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) from: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) to: string;
}

export class ListSchedulesDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsOptional() includeInactive?: string;
}

import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsBooleanString,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CLEANING_CHECK_FILTERS, CLEANING_RESULTS, OUTBREAK_STATUSES, OUTBREAK_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { MAX_CHECKLIST_ITEMS, MAX_TREND_MONTHS } from '../constants/housekeeping.constants';

const outbreakTypes = OUTBREAK_TYPES as unknown as string[];
const outbreakStatuses = OUTBREAK_STATUSES as unknown as string[];
const results = CLEANING_RESULTS as unknown as string[];
const filters = CLEANING_CHECK_FILTERS as unknown as string[];

export class ChecklistItemDto {
  @IsString() @MinLength(2) @MaxLength(200) label: string;
  @IsBoolean() @IsOptional() critical?: boolean;
}

export class CreateScheduleDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(2) @MaxLength(120) area: string;
  @IsString() @MinLength(2) @MaxLength(160) title: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(365) frequencyDays: number;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_CHECKLIST_ITEMS) @ValidateNested({ each: true }) @Type(() => ChecklistItemDto) checklist: ChecklistItemDto[];
  @IsUUID() @IsOptional() assigneeId?: string;
  @IsDateString() @IsOptional() firstDueAt?: string;
}

export class UpdateScheduleDto {
  @IsString() @MinLength(2) @MaxLength(120) @IsOptional() area?: string;
  @IsString() @MinLength(2) @MaxLength(160) @IsOptional() title?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(365) @IsOptional() frequencyDays?: number;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_CHECKLIST_ITEMS) @ValidateNested({ each: true }) @Type(() => ChecklistItemDto) @IsOptional() checklist?: ChecklistItemDto[];
  @IsUUID() @IsOptional() assigneeId?: string;
  @IsBoolean() @IsOptional() clearAssignee?: boolean;
  @IsDateString() @IsOptional() nextDueAt?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class ListSchedulesDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly assigneeId?: string;
  @IsBooleanString() @IsOptional() readonly active?: string;
}

export class ListChecksDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly scheduleId?: string;
  /** Mine means assigned to me through its schedule, or completed by me. */
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsBooleanString() @IsOptional() readonly today?: string;
  @IsBooleanString() @IsOptional() readonly spotChecks?: string;
}

export const CHECK_FILTER_VALUES = filters;

export class CreateSpotCheckDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(2) @MaxLength(120) area: string;
  /** Use the checklist of an existing schedule, or give lines of your own. */
  @IsUUID() @IsOptional() scheduleId?: string;
  @IsArray() @ArrayMaxSize(MAX_CHECKLIST_ITEMS) @ValidateNested({ each: true }) @Type(() => ChecklistItemDto) @IsOptional() checklist?: ChecklistItemDto[];
}

export class AnswerDto {
  @IsString() itemId: string;
  @IsIn(results) result: string;
  @IsString() @IsOptional() @MaxLength(500) note?: string;
}

export class CompleteCheckDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_CHECKLIST_ITEMS) @ValidateNested({ each: true }) @Type(() => AnswerDto) answers: AnswerDto[];
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class VerifyCheckDto {
  @IsString() @IsOptional() @MaxLength(1000) comments?: string;
}

export class RaiseCheckActionDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsDateString() @IsOptional() dueDate?: string;
}

export class ListOutbreaksDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(outbreakTypes) @IsOptional() readonly type?: string;
  @IsBooleanString() @IsOptional() readonly active?: string;
  @IsBooleanString() @IsOptional() readonly awaitingAuthorityReport?: string;
}

export class CreateOutbreakDto {
  @IsUUID() careHomeId: string;
  @IsIn(outbreakTypes) type: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsDateString() @IsOptional() startedAt?: string;
  @IsString() @IsOptional() @MaxLength(160) area?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(1000) @IsOptional() residentsAffected?: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(1000) @IsOptional() staffAffected?: number;
  @IsString() @IsOptional() @MaxLength(4000) controlMeasures?: string;
  @IsBoolean() @IsOptional() isolationInPlace?: boolean;
  @IsUUID() @IsOptional() leadId?: string;
}

export class UpdateOutbreakDto {
  @IsIn(outbreakTypes) @IsOptional() type?: string;
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsString() @IsOptional() @MaxLength(160) area?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(1000) @IsOptional() residentsAffected?: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(1000) @IsOptional() staffAffected?: number;
  @IsString() @IsOptional() @MaxLength(4000) controlMeasures?: string;
  @IsBoolean() @IsOptional() isolationInPlace?: boolean;
  @IsUUID() @IsOptional() leadId?: string;
}

export class TransitionOutbreakDto {
  @IsIn(outbreakStatuses) status: string;
  @IsString() @IsOptional() @MaxLength(4000) controlMeasures?: string;
  @IsString() @IsOptional() @MaxLength(4000) closureNotes?: string;
  @IsString() @IsOptional() @MaxLength(4000) lessonsLearned?: string;
}

export class AuthorityReportDto {
  @IsDateString() reportedAt: string;
  @IsString() @IsOptional() @MaxLength(120) reference?: string;
}

export class CreateIpcAuditDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(2) @MaxLength(160) area: string;
  @IsDateString() @IsOptional() auditedAt?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(100) @IsOptional() handHygieneScore?: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(100) @IsOptional() ppeScore?: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(100) @IsOptional() environmentScore?: number;
  @IsString() @IsOptional() @MaxLength(4000) findings?: string;
  @IsDateString() @IsOptional() nextDueAt?: string;
}

export class ListIpcAuditsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsBooleanString() @IsOptional() readonly overdue?: string;
}

export class IpcTrendQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_TREND_MONTHS) @IsOptional() readonly months?: number;
}

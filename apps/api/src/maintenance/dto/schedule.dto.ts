import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { RISK_LEVELS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { MAX_CHECKLIST_ITEMS } from '../constants/maintenance.constants';
import { ChecklistLineDto } from './work-order.dto';

const priorities = RISK_LEVELS as unknown as string[];

export class CreateScheduleDto {
  @IsUUID() careHomeId: string;
  /** Leave out for a schedule that covers the home rather than one asset. */
  @IsUUID() @IsOptional() assetId?: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(2000) description?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(3650) frequencyDays: number;
  @IsDateString() nextDueAt: string;
  @IsUUID() @IsOptional() assigneeId?: string;
  @IsArray() @ArrayMaxSize(MAX_CHECKLIST_ITEMS) @ValidateNested({ each: true }) @Type(() => ChecklistLineDto) @IsOptional() checklist?: ChecklistLineDto[];
  @IsIn(priorities) @IsOptional() priority?: string;
}

export class UpdateScheduleDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsString() @IsOptional() @MaxLength(2000) description?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(3650) @IsOptional() frequencyDays?: number;
  @IsDateString() @IsOptional() nextDueAt?: string;
  /** An empty string removes the assignee. */
  @IsString() @IsOptional() assigneeId?: string;
  @IsArray() @ArrayMaxSize(MAX_CHECKLIST_ITEMS) @ValidateNested({ each: true }) @Type(() => ChecklistLineDto) @IsOptional() checklist?: ChecklistLineDto[];
  @IsIn(priorities) @IsOptional() priority?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class ListSchedulesDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly assetId?: string;
  /** "true" or "false". Left out, every schedule shows. */
  @IsString() @IsOptional() readonly active?: string;
  @IsString() @IsOptional() readonly due?: string;
}

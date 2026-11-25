import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { RISK_LEVELS, WORK_ORDER_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { MAX_CHECKLIST_ITEMS } from '../constants/maintenance.constants';

const priorities = RISK_LEVELS as unknown as string[];
const types = WORK_ORDER_TYPES as unknown as string[];

export class ChecklistLineDto {
  @IsString() @MinLength(1) @MaxLength(200) text: string;
}

export class ChecklistResultDto {
  @IsString() @MinLength(1) @MaxLength(200) text: string;
  @IsIn(['PASS', 'FAIL']) result: 'PASS' | 'FAIL';
  @IsString() @IsOptional() @MaxLength(500) note?: string;
}

export class CreateWorkOrderDto {
  @IsUUID() careHomeId: string;
  /** Anyone who may report faults can raise a fault; planned and inspection jobs need edit rights. */
  @IsIn(types) @IsOptional() type?: string;
  @IsUUID() @IsOptional() assetId?: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(4000) description?: string;
  @IsString() @IsOptional() @MaxLength(160) location?: string;
  @IsIn(priorities) @IsOptional() priority?: string;
  @IsDateString() @IsOptional() dueDate?: string;
  @IsArray() @ArrayMaxSize(MAX_CHECKLIST_ITEMS) @ValidateNested({ each: true }) @Type(() => ChecklistLineDto) @IsOptional() checklist?: ChecklistLineDto[];
}

export class UpdateWorkOrderDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsString() @IsOptional() @MaxLength(4000) description?: string;
  @IsString() @IsOptional() @MaxLength(160) location?: string;
  @IsIn(priorities) @IsOptional() priority?: string;
  @IsDateString() @IsOptional() dueDate?: string;
  @IsString() @IsOptional() @MaxLength(120) supplierId?: string;
}

export class AssignWorkOrderDto {
  @IsUUID() assigneeId: string;
  @IsDateString() @IsOptional() dueDate?: string;
}

/** Why a job is put on hold, sent back or cancelled. */
export class ReasonDto {
  @IsString() @MinLength(3) @MaxLength(1000) reason: string;
}

export class CompleteWorkOrderDto {
  @IsString() @MinLength(5) @MaxLength(4000) resolutionNotes: string;
  @Type(() => Number) @IsNumber() @Min(0) @Max(10_000) labourHours: number;
  @Type(() => Number) @IsNumber() @Min(0) cost: number;
  @IsArray() @ArrayMaxSize(MAX_CHECKLIST_ITEMS) @ValidateNested({ each: true }) @Type(() => ChecklistResultDto) @IsOptional() checklistResults?: ChecklistResultDto[];
  /** True to put the asset back in use when it was marked "in repair". The caller chooses; it is never automatic. */
  @IsBoolean() @IsOptional() returnAssetToService?: boolean;
  @IsString() @IsOptional() @MaxLength(120) supplierId?: string;
}

export class VerifyWorkOrderDto {
  @IsString() @IsOptional() @MaxLength(1000) comments?: string;
}

export class FollowUpDto {
  @Type(() => Number) @IsInt() @Min(0) itemIndex: number;
  @IsIn(['WORK_ORDER', 'ACTION']) mode: 'WORK_ORDER' | 'ACTION';
  @IsString() @IsOptional() @MaxLength(160) title?: string;
  @IsIn(priorities) @IsOptional() priority?: string;
}

export class ListWorkOrdersDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(types) @IsOptional() readonly type?: string;
  @IsIn(priorities) @IsOptional() readonly priority?: string;
  @IsUUID() @IsOptional() readonly assigneeId?: string;
  @IsUUID() @IsOptional() readonly assetId?: string;
  @IsUUID() @IsOptional() readonly scheduleId?: string;
  /** "true" for jobs assigned to me. */
  @IsString() @IsOptional() readonly mine?: string;
  /** "true" for jobs not yet completed. */
  @IsString() @IsOptional() readonly open?: string;
  @IsString() @IsOptional() readonly overdue?: string;
  @IsString() @IsOptional() readonly awaitingVerification?: string;
  @IsString() @IsOptional() readonly unassigned?: string;
  /** "true" for open jobs at high or urgent priority. */
  @IsString() @IsOptional() readonly urgent?: string;
}

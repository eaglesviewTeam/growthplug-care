import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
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
import { CHECK_OUTCOMES, CONTINUITY_PLAN_TYPES, PREPAREDNESS_CHECK_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const planTypes = CONTINUITY_PLAN_TYPES as unknown as string[];
const checkTypes = PREPAREDNESS_CHECK_TYPES as unknown as string[];
const outcomes = CHECK_OUTCOMES as unknown as string[];

export class ContinuityContactDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;
  @IsString() @IsOptional() @MaxLength(120) role?: string;
  @IsString() @MinLength(3) @MaxLength(40) phone: string;
  @IsString() @IsOptional() @MaxLength(200) email?: string;
  @IsInt() @Min(1) @Max(99) @IsOptional() priority?: number;
}

export class CreatePlanDto {
  /** Leave out for a plan that covers the whole organisation. */
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsIn(planTypes) type: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(4000) scenario?: string;
  @IsString() @IsOptional() @MaxLength(20000) content?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsDateString() @IsOptional() reviewDate?: string;
  @IsDateString() @IsOptional() nextTestDue?: string;
  @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => ContinuityContactDto) @IsOptional() contacts?: ContinuityContactDto[];
}

export class UpdatePlanDto {
  @IsIn(planTypes) @IsOptional() type?: string;
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsString() @IsOptional() @MaxLength(4000) scenario?: string;
  @IsString() @IsOptional() @MaxLength(20000) content?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsDateString() @IsOptional() reviewDate?: string;
  @IsDateString() @IsOptional() nextTestDue?: string;
}

export class SaveContactsDto {
  @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => ContinuityContactDto) contacts: ContinuityContactDto[];
}

export class ApprovePlanDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class ArchivePlanDto {
  @IsString() @IsOptional() @MaxLength(2000) reason?: string;
}

export class ExercisePlanDto {
  @IsDateString() @IsOptional() performedAt?: string;
  @IsIn(outcomes) outcome: string;
  @IsString() @IsOptional() @MaxLength(4000) notes?: string;
  @IsDateString() @IsOptional() nextTestDue?: string;
  @IsBoolean() @IsOptional() raiseAction?: boolean;
}

export class ListPlansDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(planTypes) @IsOptional() readonly type?: string;
  @IsString() @IsOptional() readonly reviewDue?: string;
  @IsString() @IsOptional() readonly testDue?: string;
}

export class CreateCheckDto {
  @IsUUID() careHomeId: string;
  @IsIn(checkTypes) checkType: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsInt() @Min(1) @Max(1095) frequencyDays: number;
  @IsDateString() nextDueAt: string;
  @IsUUID() @IsOptional() assigneeId?: string;
  @IsString() @IsOptional() @MaxLength(4000) steps?: string;
}

export class UpdateCheckDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsInt() @Min(1) @Max(1095) @IsOptional() frequencyDays?: number;
  @IsDateString() @IsOptional() nextDueAt?: string;
  @IsUUID() @IsOptional() assigneeId?: string;
  @IsString() @IsOptional() @MaxLength(4000) steps?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class RecordCheckDto {
  @IsDateString() @IsOptional() performedAt?: string;
  @IsIn(outcomes) outcome: string;
  @IsString() @IsOptional() @MaxLength(4000) notes?: string;
  @IsString() @IsOptional() @MaxLength(4000) issues?: string;
  @IsInt() @Min(0) @Max(5000) @IsOptional() participants?: number;
  /** Staff who took part. When given, the head count is worked out from this list. */
  @IsArray() @ArrayMaxSize(500) @IsUUID('all', { each: true }) @IsOptional() attendedIds?: string[];
  /** Staff expected who did not take part. */
  @IsArray() @ArrayMaxSize(500) @IsUUID('all', { each: true }) @IsOptional() absentIds?: string[];
  @IsBoolean() @IsOptional() raiseAction?: boolean;
}

export class MissedDrillsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class ListChecksDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(checkTypes) @IsOptional() readonly checkType?: string;
  /** OVERDUE, DUE_SOON or ON_TRACK. */
  @IsString() @IsOptional() readonly state?: string;
  @IsString() @IsOptional() readonly mine?: string;
  @IsString() @IsOptional() readonly includeInactive?: string;
}

export class OverviewQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class EmergencyQueryDto {
  @IsUUID() readonly careHomeId: string;
}

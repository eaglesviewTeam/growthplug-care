import {
  ArrayMaxSize,
  IsArray,
  IsBooleanString,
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
  ValidateIf,
} from 'class-validator';
import { ACTION_REFERENCE_SOURCE_TYPES, ACTION_SOURCE_GROUPS, CORRECTIVE_ACTION_SOURCES, RISK_LEVELS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const risk = RISK_LEVELS as unknown as string[];

export class CreateActionDto {
  /** Needed for a manual action; taken from the finding or review otherwise. */
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(4000) description?: string;
  @IsIn(CORRECTIVE_ACTION_SOURCES as unknown as string[]) @IsOptional() sourceType?: string;
  @IsUUID() @IsOptional() sourceId?: string;
  @IsIn(risk) @IsOptional() priority?: string;
  @IsIn(risk) @IsOptional() riskLevel?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsUUID() @IsOptional() managerId?: string;
  @IsDateString() @IsOptional() dueDate?: string;
  @IsString() @IsOptional() @MaxLength(4000) actionPlan?: string;
  @IsString() @IsOptional() @MaxLength(2000) verificationRequirements?: string;
  /** Why the gap happened. */
  @IsString() @IsOptional() @MaxLength(2000) rootCause?: string;
  /** For actions from an inspection or a regulatory breach: the report or notice they came from. */
  @IsString() @IsOptional() @MaxLength(160) sourceReference?: string;
  /** The risk assessment that measures what this action means for residents. */
  @IsUUID() @IsOptional() riskId?: string;
  /** Staff whose training must be put right. They are recorded for inspectors; they do not close the action. */
  @IsArray() @ArrayMaxSize(40) @IsUUID(undefined, { each: true }) @IsOptional() trainingStaffIds?: string[];
}

export class UpdateActionDto {
  @IsString() @IsOptional() @MaxLength(2000) rootCause?: string;
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsString() @IsOptional() @MaxLength(4000) description?: string;
  @IsIn(risk) @IsOptional() priority?: string;
  @IsIn(risk) @IsOptional() riskLevel?: string;
  @IsUUID() @IsOptional() managerId?: string;
  @IsDateString() @IsOptional() dueDate?: string;
  @IsString() @IsOptional() @MaxLength(4000) actionPlan?: string;
  @IsString() @IsOptional() @MaxLength(2000) verificationRequirements?: string;
  /** A risk assessment id, or an empty string to unlink it. */
  @ValidateIf((_object, value) => value !== '') @IsUUID() @IsOptional() riskId?: string;
  @IsArray() @ArrayMaxSize(40) @IsUUID(undefined, { each: true }) @IsOptional() trainingStaffIds?: string[];
}

export class TickChecklistDto {
  @IsBoolean() completed: boolean;
}

export class ActionPeopleQueryDto {
  @IsUUID() careHomeId: string;
  @IsIn(['owner', 'manager', 'staff']) role: string;
}

export class ActionReferenceOptionsQueryDto {
  @IsUUID() careHomeId: string;
  @IsIn(ACTION_REFERENCE_SOURCE_TYPES as unknown as string[]) sourceType: string;
}

export class AssignActionDto {
  @IsUUID() ownerId: string;
  @IsUUID() @IsOptional() managerId?: string;
  @IsDateString() @IsOptional() dueDate?: string;
}

export class ProgressUpdateDto {
  @IsString() @MinLength(3) @MaxLength(2000) note: string;
  @IsInt() @Min(0) @Max(99) @IsOptional() progress?: number;
}

export class SubmitActionDto {
  @IsString() @MinLength(3) @MaxLength(2000) notes: string;
}

export class VerifyActionDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
  /** Verify and close in one step, for people allowed to do both. */
  @IsBoolean() @IsOptional() close?: boolean;
}

export class RejectActionDto {
  @IsString() @MinLength(3) @MaxLength(2000) comments: string;
}

export class CloseActionDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class ReopenActionDto {
  @IsString() @MinLength(3) @MaxLength(2000) reason: string;
  @IsDateString() @IsOptional() dueDate?: string;
}

export class CancelActionDto {
  @IsString() @MinLength(3) @MaxLength(500) reason: string;
}

export class ListActionsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly ownerId?: string;
  @IsIn(risk) @IsOptional() readonly priority?: string;
  @IsIn(CORRECTIVE_ACTION_SOURCES as unknown as string[]) @IsOptional() readonly sourceType?: string;
  @IsUUID() @IsOptional() readonly sourceId?: string;
  /** One Action Center tab: actions raised from inspections, audits or feedback. */
  @IsIn(Object.keys(ACTION_SOURCE_GROUPS)) @IsOptional() readonly sourceGroup?: string;
  /** Actions I own or am responsible for. */
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsBooleanString() @IsOptional() readonly overdue?: string;
  @IsBooleanString() @IsOptional() readonly dueToday?: string;
  /** Everything still to be done: not yet closed, cancelled or verified. */
  @IsBooleanString() @IsOptional() readonly open?: string;
  @IsBooleanString() @IsOptional() readonly unassigned?: string;
}

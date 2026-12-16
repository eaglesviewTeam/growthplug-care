import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBooleanString,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  ValidateIf,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { AUDIT_TYPES, COMPLIANCE_FREQUENCIES, RISK_LEVELS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class ScheduleAuditDto {
  @IsUUID() templateId: string;
  @IsString() @IsOptional() @MaxLength(160) title?: string;
  /** One audit is created per home, so a group-level programme is a single request. */
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsUUID(undefined, { each: true }) careHomeIds: string[];
  /** Needed unless auditorRoleId is given. */
  @ValidateIf((dto: ScheduleAuditDto) => !dto.auditorRoleId) @IsUUID() auditorId?: string;
  /** Picks each home's auditor from the people holding this role there, such as its regional manager. */
  @IsUUID() @IsOptional() auditorRoleId?: string;
  @IsUUID() @IsOptional() leadId?: string;
  @IsIn(AUDIT_TYPES as unknown as string[]) @IsOptional() auditType?: string;
  @IsString() @IsOptional() @MaxLength(160) externalBody?: string;
  @IsString() @IsOptional() @MaxLength(200) externalContact?: string;
  @IsDateString() scheduledDate: string;
  @IsDateString() dueDate: string;
  @IsIn(COMPLIANCE_FREQUENCIES as unknown as string[]) @IsOptional() frequency?: string;
  @IsIn(RISK_LEVELS as unknown as string[]) @IsOptional() priority?: string;
  @IsString() @IsOptional() @MaxLength(1000) scope?: string;
  @IsString() @IsOptional() @MaxLength(2000) instructions?: string;
}

export class UpdateAuditDto {
  @IsUUID() @IsOptional() auditorId?: string;
  @IsUUID() @IsOptional() leadId?: string | null;
  @IsDateString() @IsOptional() scheduledDate?: string;
  @IsDateString() @IsOptional() dueDate?: string;
  @IsString() @IsOptional() @MaxLength(2000) instructions?: string;
}

export class AnswerLinkDto {
  @IsString() @MinLength(2) @MaxLength(160) title: string;
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true }) @MaxLength(2000) url: string;
}

export class AnswerDto {
  @IsUUID() questionId: string;
  /** Long enough for a drawn signature (a small PNG); other answers are far shorter. */
  @IsString() @IsOptional() @MaxLength(60000) value?: string;
  @IsString() @IsOptional() @MaxLength(2000) comment?: string;
  @IsArray() @ArrayMaxSize(20) @IsUUID(undefined, { each: true }) @IsOptional() evidenceIds?: string[];
  /** Web pages given as evidence, beside uploaded files and files from Evidence Management. */
  @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => AnswerLinkDto) @IsOptional() evidenceUrls?: AnswerLinkDto[];
}

export class SaveAnswersDto {
  @IsArray() @ArrayMaxSize(400) @ValidateNested({ each: true }) @Type(() => AnswerDto) answers: AnswerDto[];
}

/** Schedules a follow-up audit: a retake of a failed one, or the next round after a pass. */
export class FollowUpAuditDto {
  @IsDateString() scheduledDate: string;
  @IsDateString() dueDate: string;
  /** AD_HOC for a one-off; any other frequency repeats once each audit is approved. Left out, a retake is one-off. */
  @IsIn(COMPLIANCE_FREQUENCIES as unknown as string[]) @IsOptional() frequency?: string;
}

export class DecideAuditDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class CancelAuditDto {
  @IsString() @MinLength(3) @MaxLength(500) reason: string;
}

export class ListAuditsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly auditorId?: string;
  @IsUUID() @IsOptional() readonly templateId?: string;
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsBooleanString() @IsOptional() readonly overdue?: string;
  @IsIn(AUDIT_TYPES as unknown as string[]) @IsOptional() readonly auditType?: string;
}

export class AuditRoleHoldersQueryDto {
  @IsUUID() roleId: string;
  /** Comma-separated care home ids. */
  @IsString() @MaxLength(4000) careHomeIds: string;
}

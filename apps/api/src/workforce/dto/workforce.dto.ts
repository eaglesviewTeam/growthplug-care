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
import { OUTSTANDING_KINDS, STAFF_REVIEW_TYPES, TRAINING_SOURCES, WORKFORCE_COMPLIANCE_STATES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { BULK_RECORD_LIMIT } from '../constants/workforce.constants';

const complianceStates = WORKFORCE_COMPLIANCE_STATES as unknown as string[];
const outstandingKinds = OUTSTANDING_KINDS as unknown as string[];
const sources = TRAINING_SOURCES as unknown as string[];
const reviewTypes = STAFF_REVIEW_TYPES as unknown as string[];

/** Status carries the employment status here. */
export class ListWorkforceDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly departmentId?: string;
  @IsUUID() @IsOptional() readonly managerId?: string;
  @IsIn(complianceStates) @IsOptional() readonly complianceState?: string;
}

export class ListOutstandingDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly departmentId?: string;
  @IsUUID() @IsOptional() readonly managerId?: string;
  @IsIn(outstandingKinds) @IsOptional() readonly kind?: string;
  @IsUUID() @IsOptional() readonly courseId?: string;
}

export class SummaryQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class ListCoursesDto extends PaginationOptionsDto {
  @IsString() @IsOptional() readonly category?: string;
  @IsBooleanString() @IsOptional() readonly active?: string;
  @IsIn(sources) @IsOptional() readonly source?: string;
}

export class AudienceDto {
  @IsBoolean() @IsOptional() allStaff?: boolean;
  @IsArray() @IsString({ each: true }) @MaxLength(120, { each: true }) @ArrayMaxSize(50) @IsOptional() jobTitles?: string[];
  @IsArray() @IsUUID('all', { each: true }) @ArrayMaxSize(50) @IsOptional() departmentIds?: string[];
  @IsArray() @IsString({ each: true }) @ArrayMaxSize(50) @IsOptional() roleKeys?: string[];
  @IsArray() @IsUUID('all', { each: true }) @ArrayMaxSize(100) @IsOptional() careHomeIds?: string[];
}

export class SaveCourseDto {
  @IsString() @MinLength(2) @MaxLength(40) code: string;
  @IsString() @MinLength(2) @MaxLength(160) name: string;
  @IsString() @MaxLength(2000) @IsOptional() description?: string;
  @IsString() @MaxLength(80) @IsOptional() category?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(120) @IsOptional() validityMonths?: number | null;
  @IsBoolean() @IsOptional() isMandatory?: boolean;
  @ValidateNested() @Type(() => AudienceDto) @IsOptional() audience?: AudienceDto;
  @IsIn(sources) @IsOptional() source?: string;
  @IsString() @MaxLength(80) @IsOptional() externalCode?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class RecordTrainingDto {
  @IsUUID() userId: string;
  @IsUUID() courseId: string;
  @IsDateString() completedAt: string;
  @IsDateString() @IsOptional() expiresAt?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(100) @IsOptional() score?: number;
  @IsString() @MaxLength(120) @IsOptional() externalReference?: string;
}

export class BulkRecordTrainingDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(BULK_RECORD_LIMIT) @IsUUID('all', { each: true }) userIds: string[];
  @IsUUID() courseId: string;
  @IsDateString() completedAt: string;
  @IsDateString() @IsOptional() expiresAt?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(100) @IsOptional() score?: number;
}

export class AttachCertificateDto {
  @IsUUID() evidenceId: string;
}

export class QualificationDto {
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsString() @MaxLength(160) @IsOptional() awardingBody?: string;
  @IsDateString() @IsOptional() awardedAt?: string;
}

export class RegistrationDto {
  @IsString() @MinLength(2) @MaxLength(120) body: string;
  @IsString() @MinLength(1) @MaxLength(80) registrationNumber: string;
  @IsDateString() @IsOptional() registeredAt?: string;
  @IsDateString() @IsOptional() expiresAt?: string;
  @IsDateString() @IsOptional() lastCheckedAt?: string;
}

export class UpdateRegistrationDto {
  @IsString() @MinLength(1) @MaxLength(80) @IsOptional() registrationNumber?: string;
  @IsDateString() @IsOptional() expiresAt?: string;
  @IsDateString() @IsOptional() lastCheckedAt?: string;
}

export class CompetencyDto {
  @IsString() @MinLength(2) @MaxLength(200) competency: string;
  @IsDateString() assessedAt: string;
  @IsUUID() @IsOptional() assessorId?: string;
  @IsBoolean() @IsOptional() isCompetent?: boolean;
  @IsDateString() @IsOptional() nextDueAt?: string;
  @IsString() @MaxLength(2000) @IsOptional() notes?: string;
}

export class StaffReviewDto {
  @IsIn(reviewTypes) type: string;
  @IsDateString() occurredAt: string;
  /** When left out, the interval for the type is suggested. */
  @IsDateString() @IsOptional() nextDueAt?: string;
  @IsUUID() @IsOptional() conductedById?: string;
  @IsString() @MaxLength(4000) @IsOptional() notes?: string;
}

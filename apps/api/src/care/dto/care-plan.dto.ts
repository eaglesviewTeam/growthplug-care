import { IsBoolean, IsBooleanString, IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CARE_PLAN_DOMAINS, CARE_REVIEW_OUTCOMES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const domains = CARE_PLAN_DOMAINS as unknown as string[];
const outcomes = CARE_REVIEW_OUTCOMES as unknown as string[];

export class CreateCarePlanDto {
  @IsUUID() residentId: string;
  @IsIn(domains) domain: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(4000) summary?: string;
  @IsString() @IsOptional() @MaxLength(6000) goals?: string;
  @IsString() @IsOptional() @MaxLength(6000) interventions?: string;
  @IsString() @IsOptional() @MaxLength(4000) risks?: string;
  @IsString() @IsOptional() @MaxLength(4000) preferences?: string;
}

export class UpdateCarePlanDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsString() @IsOptional() @MaxLength(4000) summary?: string;
  @IsString() @IsOptional() @MaxLength(6000) goals?: string;
  @IsString() @IsOptional() @MaxLength(6000) interventions?: string;
  @IsString() @IsOptional() @MaxLength(4000) risks?: string;
  @IsString() @IsOptional() @MaxLength(4000) preferences?: string;
}

export class ApproveCarePlanDto {
  @IsDateString() @IsOptional() reviewDate?: string;
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class ArchiveCarePlanDto {
  @IsString() @MinLength(3) @MaxLength(1000) reason: string;
}

export class RecordCareReviewDto {
  @IsIn(outcomes) outcome: string;
  @IsString() @IsOptional() @MaxLength(4000) notes?: string;
  @IsBoolean() @IsOptional() residentInvolved?: boolean;
  @IsBoolean() @IsOptional() familyInvolved?: boolean;
  @IsDateString() @IsOptional() nextReviewAt?: string;
}

export class ListCarePlansDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly residentId?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(domains) @IsOptional() readonly domain?: string;
  @IsIn(['OVERDUE', 'DUE_SOON']) @IsOptional() readonly reviewState?: string;
  @IsBooleanString() @IsOptional() readonly mine?: string;
}

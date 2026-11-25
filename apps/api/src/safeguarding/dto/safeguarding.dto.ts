import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import {
  RISK_LEVELS,
  SAFEGUARDING_CONCERN_CATEGORIES,
  SAFEGUARDING_REFERRAL_STATUSES,
  SAFEGUARDING_STATUSES,
} from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class RaiseConcernDto {
  @IsUUID() careHomeId: string;
  @IsIn(SAFEGUARDING_CONCERN_CATEGORIES as unknown as string[]) concernCategory: string;
  @IsString() @MinLength(2) @MaxLength(160) individualName: string;
  @IsString() @IsOptional() @MaxLength(80) individualReference?: string;
  @IsDateString() @IsOptional() occurredAt?: string;
  @IsString() @MinLength(10) @MaxLength(8000) description: string;
  @IsString() @IsOptional() @MaxLength(4000) protectiveActions?: string;
  @IsBoolean() @IsOptional() isConfidential?: boolean;
  @IsIn(RISK_LEVELS as unknown as string[]) @IsOptional() severity?: string;
}

export class UpdateConcernDto {
  @IsIn(SAFEGUARDING_CONCERN_CATEGORIES as unknown as string[]) @IsOptional() concernCategory?: string;
  @IsString() @MinLength(2) @MaxLength(160) @IsOptional() individualName?: string;
  @IsString() @IsOptional() @MaxLength(80) individualReference?: string;
  @IsDateString() @IsOptional() occurredAt?: string;
  @IsString() @MinLength(10) @MaxLength(8000) @IsOptional() description?: string;
  @IsString() @IsOptional() @MaxLength(4000) protectiveActions?: string;
  @IsIn(RISK_LEVELS as unknown as string[]) @IsOptional() severity?: string;
  @IsString() @IsOptional() @MaxLength(8000) riskAssessment?: string;
  @IsString() @IsOptional() @MaxLength(8000) investigationNotes?: string;
  @IsString() @IsOptional() @MaxLength(4000) followUpActions?: string;
  @IsDateString() @IsOptional() reviewDate?: string;
}

export class TransitionDto {
  @IsIn(SAFEGUARDING_STATUSES as unknown as string[]) status: string;
  @IsString() @IsOptional() @MaxLength(4000) comments?: string;
  @IsString() @IsOptional() @MaxLength(4000) outcome?: string;
}

export class AssignLeadDto {
  @IsUUID() leadId: string;
}

export class UpdateReferralDto {
  @IsIn(SAFEGUARDING_REFERRAL_STATUSES as unknown as string[]) status: string;
  @IsString() @IsOptional() @MaxLength(160) agency?: string;
  @IsString() @IsOptional() @MaxLength(80) reference?: string;
  @IsDateString() @IsOptional() referralDate?: string;
  @IsString() @IsOptional() @MaxLength(4000) notes?: string;
}

export class ListSafeguardingDto extends PaginationOptionsDto {
  @IsString() @IsOptional() readonly referralStatus?: string;
  @IsIn(RISK_LEVELS as unknown as string[]) @IsOptional() readonly severity?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly leadId?: string;
  @IsString() @IsOptional() readonly category?: string;
  @IsString() @IsOptional() readonly mine?: string;
  @IsString() @IsOptional() readonly reviewDue?: string;
  @IsString() @IsOptional() readonly unassigned?: string;
}

import {
  IsBoolean,
  IsBooleanString,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  ACKNOWLEDGEMENT_METHODS,
  COMMUNICATION_CHANNELS,
  COMMUNICATION_DIRECTIONS,
  COMPLAINT_CATEGORIES,
  COMPLAINT_OUTCOMES,
  DUTY_OF_CANDOUR_ANSWERS,
  FEEDBACK_CHANNELS,
  FEEDBACK_PROVIDER_TYPES,
  NOTIFIABLE_ANSWERS,
  RESOLVED_ANSWERS,
  RISK_LEVELS,
} from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const categories = COMPLAINT_CATEGORIES as unknown as string[];
const channels = COMMUNICATION_CHANNELS as unknown as string[];

export class CreateComplaintDto {
  @IsUUID() careHomeId: string;
  @IsIn(categories) category: string;
  @IsDateString() @IsOptional() receivedAt?: string;
  @IsString() @MinLength(2) @MaxLength(160) complainantName: string;
  @IsEmail() @IsOptional() @MaxLength(200) complainantEmail?: string;
  @IsString() @IsOptional() @MaxLength(40) complainantPhone?: string;
  @IsString() @IsOptional() @MaxLength(120) relationshipToResident?: string;
  @IsString() @IsOptional() @MaxLength(160) residentName?: string;
  @IsString() @MinLength(10) @MaxLength(5000) description: string;
  @IsString() @IsOptional() @MaxLength(2000) desiredOutcome?: string;
  /** True when the complainant was already acknowledged in person or by phone as it came in. */
  @IsBoolean() @IsOptional() acknowledgedOnReceipt?: boolean;
  @IsIn(FEEDBACK_PROVIDER_TYPES as unknown as string[]) @IsOptional() providerType?: string;
  @IsIn(FEEDBACK_CHANNELS as unknown as string[]) @IsOptional() channel?: string;
  @IsUUID() @IsOptional() receivedById?: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsIn(RISK_LEVELS as unknown as string[]) @IsOptional() severity?: string;
  @IsUUID() @IsOptional() relatedIncidentId?: string;
  @IsBoolean() @IsOptional() investigationRequired?: boolean;
  @IsIn(DUTY_OF_CANDOUR_ANSWERS as unknown as string[]) @IsOptional() dutyOfCandour?: string;
  @IsIn(NOTIFIABLE_ANSWERS as unknown as string[]) @IsOptional() notifiable?: string;
  @IsString() @IsOptional() @MaxLength(5000) actionsAlreadyTaken?: string;
  @IsIn(ACKNOWLEDGEMENT_METHODS as unknown as string[]) @IsOptional() acknowledgementMethod?: string;
}

export class UpdateComplaintDto {
  @IsIn(categories) @IsOptional() category?: string;
  @IsString() @MinLength(2) @MaxLength(160) @IsOptional() complainantName?: string;
  @IsEmail() @IsOptional() @MaxLength(200) complainantEmail?: string;
  @IsString() @IsOptional() @MaxLength(40) complainantPhone?: string;
  @IsString() @IsOptional() @MaxLength(120) relationshipToResident?: string;
  @IsString() @IsOptional() @MaxLength(160) residentName?: string;
  @IsString() @MinLength(10) @MaxLength(5000) @IsOptional() description?: string;
  @IsString() @IsOptional() @MaxLength(2000) desiredOutcome?: string;
  @IsString() @IsOptional() @MaxLength(8000) investigationDetails?: string;
  @IsIn(FEEDBACK_PROVIDER_TYPES as unknown as string[]) @IsOptional() providerType?: string;
  @IsIn(FEEDBACK_CHANNELS as unknown as string[]) @IsOptional() channel?: string;
  @IsUUID() @IsOptional() receivedById?: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsIn(RISK_LEVELS as unknown as string[]) @IsOptional() severity?: string;
  @IsUUID() @IsOptional() relatedIncidentId?: string;
  @IsBoolean() @IsOptional() investigationRequired?: boolean;
  @IsIn(DUTY_OF_CANDOUR_ANSWERS as unknown as string[]) @IsOptional() dutyOfCandour?: string;
  @IsIn(NOTIFIABLE_ANSWERS as unknown as string[]) @IsOptional() notifiable?: string;
  @IsString() @IsOptional() @MaxLength(5000) actionsAlreadyTaken?: string;
  @IsIn(ACKNOWLEDGEMENT_METHODS as unknown as string[]) @IsOptional() acknowledgementMethod?: string;
  @IsIn(RESOLVED_ANSWERS as unknown as string[]) @IsOptional() resolvedState?: string;
  @IsString() @IsOptional() @MaxLength(5000) lessonsLearned?: string;
}

export class ListComplaintsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly handlerId?: string;
  @IsString() @IsOptional() readonly category?: string;
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsIn(['OVERDUE', 'DUE_SOON']) @IsOptional() readonly deadlineState?: string;
  @IsBooleanString() @IsOptional() readonly unacknowledged?: string;
  @IsBooleanString() @IsOptional() readonly reopened?: string;
  @IsIn(RISK_LEVELS as unknown as string[]) @IsOptional() readonly severity?: string;
}

export class AcknowledgeComplaintDto {
  @IsDateString() @IsOptional() acknowledgedAt?: string;
  @IsIn(channels) @IsOptional() channel?: string;
  @IsString() @IsOptional() @MaxLength(2000) summary?: string;
}

export class AssignComplaintDto {
  @IsUUID() handlerId: string;
}

export class StartInvestigationDto {
  @IsString() @IsOptional() @MaxLength(8000) investigationDetails?: string;
}

export class RespondComplaintDto {
  @IsString() @IsOptional() @MaxLength(8000) investigationDetails?: string;
  @IsString() @MinLength(10) @MaxLength(5000) response: string;
  @IsIn(channels) channel: string;
  @IsDateString() @IsOptional() sentAt?: string;
}

export class ResolveComplaintDto {
  @IsString() @MinLength(5) @MaxLength(5000) resolution: string;
  @IsIn(COMPLAINT_OUTCOMES as unknown as string[]) outcome: string;
}

export class CloseComplaintDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class ReopenComplaintDto {
  @IsString() @MinLength(5) @MaxLength(1000) reason: string;
}

export class AddCommunicationDto {
  @IsIn(COMMUNICATION_DIRECTIONS as unknown as string[]) direction: string;
  @IsIn(channels) channel: string;
  @IsString() @MinLength(3) @MaxLength(3000) summary: string;
  @IsDateString() @IsOptional() occurredAt?: string;
}

export class SatisfactionDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(5) rating: number;
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

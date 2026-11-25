import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsBooleanString, IsDateString, IsIn, IsObject, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { INCIDENT_KINDS, INCIDENT_PERSON_TYPES, RISK_LEVELS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const risk = RISK_LEVELS as unknown as string[];

export class PersonInvolvedDto {
  @IsString() @MinLength(1) @MaxLength(120) name: string;
  @IsString() @IsOptional() @MaxLength(120) role?: string;
  @IsIn(INCIDENT_PERSON_TYPES as unknown as string[]) type: string;
}

export class WitnessDto {
  @IsString() @MinLength(1) @MaxLength(120) name: string;
  @IsString() @IsOptional() @MaxLength(200) contact?: string;
  @IsString() @IsOptional() @MaxLength(2000) statement?: string;
}

export class ExternalNotificationDto {
  @IsString() @MinLength(1) @MaxLength(160) agency: string;
  @IsDateString() notifiedAt: string;
  @IsString() @IsOptional() @MaxLength(120) reference?: string;
  @IsString() @IsOptional() @MaxLength(2000) body?: string;
}

export class ReportIncidentDto {
  @IsUUID() careHomeId: string;
  @IsIn(INCIDENT_KINDS as unknown as string[]) @IsOptional() kind?: string;
  @IsUUID() categoryId: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsDateString() incidentAt: string;
  @IsString() @IsOptional() @MaxLength(200) location?: string;
  @IsString() @MinLength(3) @MaxLength(6000) description: string;
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => PersonInvolvedDto) @IsOptional() peopleInvolved?: PersonInvolvedDto[];
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => WitnessDto) @IsOptional() witnesses?: WitnessDto[];
  @IsString() @IsOptional() @MaxLength(4000) immediateActions?: string;
  @IsString() @IsOptional() @MaxLength(4000) injuryDetails?: string;
  @IsString() @IsOptional() @MaxLength(4000) potentialConsequences?: string;
  @IsIn(risk) severity: string;
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => ExternalNotificationDto) @IsOptional() externalNotifications?: ExternalNotificationDto[];
}

export class UpdateIncidentDto extends PartialType(OmitType(ReportIncidentDto, ['careHomeId'] as const)) {}

export class CompleteTriageDto {
  @IsIn(risk) severity: string;
  @IsUUID() investigatorId: string;
  @IsBoolean() @IsOptional() severityConfirmed?: boolean;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class SubmitInvestigationDto {
  @IsString() @MinLength(3) @MaxLength(8000) findings: string;
  @IsString() @MinLength(3) @MaxLength(4000) rootCause: string;
  @IsString() @IsOptional() @MaxLength(4000) lessonsLearned?: string;
}

export class RaiseActionChoiceDto {
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsDateString() @IsOptional() dueDate?: string;
}

export class ReviewIncidentDto {
  @IsIn(['APPROVE', 'RETURN']) decision: 'APPROVE' | 'RETURN';
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
  /** Only used when approving: the reviewer chose to raise an action at the same time. */
  @IsObject() @ValidateNested() @Type(() => RaiseActionChoiceDto) @IsOptional() raiseAction?: RaiseActionChoiceDto;
}

export class CloseIncidentDto {
  @IsString() @MinLength(3) @MaxLength(2000) comments: string;
}

export class ListIncidentsDto extends PaginationOptionsDto {
  @IsIn(risk) @IsOptional() readonly severity?: string;
  @IsIn(INCIDENT_KINDS as unknown as string[]) @IsOptional() readonly kind?: string;
  @IsUUID() @IsOptional() readonly categoryId?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly investigatorId?: string;
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsBooleanString() @IsOptional() readonly triageLate?: string;
  @IsBooleanString() @IsOptional() readonly open?: string;
}

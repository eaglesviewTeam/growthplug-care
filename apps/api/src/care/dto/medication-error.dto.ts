import { IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { MEDICATION_ERROR_KINDS, MEDICATION_ERROR_SEVERITIES } from '@growthplug-care/shared-types';

export class ReportMedicationErrorDto {
  @IsUUID() careHomeId: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsUUID() @IsOptional() medicationId?: string;
  @IsIn(MEDICATION_ERROR_KINDS as unknown as string[]) kind: string;
  @IsIn(MEDICATION_ERROR_SEVERITIES as unknown as string[]) severity: string;
  @IsDateString() occurredAt: string;
  @IsString() @MaxLength(2000) description: string;
  @IsString() @IsOptional() @MaxLength(1000) actionTaken?: string;
}

export class ReviewMedicationErrorDto {
  @IsString() @MaxLength(2000) reviewNote: string;
}

export class ListMedicationErrorsDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsIn(['OPEN', 'REVIEWED']) @IsOptional() status?: string;
}

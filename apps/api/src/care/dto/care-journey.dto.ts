import { IsBoolean, IsDateString, IsIn, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { CareFormAnswers } from '@growthplug-care/shared-types';

export class SetResidentFormDto {
  @IsBoolean() applies: boolean;
}

export class SubmitCareResponseDto {
  @IsObject() answers: CareFormAnswers;
}

export class DecideCareResponseDto {
  @IsIn(['APPROVE', 'REJECT']) decision: 'APPROVE' | 'REJECT';
  @IsString() @IsOptional() @MaxLength(2000) note?: string;
}

export class DiagnosisDto {
  @IsString() @MinLength(2) @MaxLength(200) condition: string;
  @IsDateString() @IsOptional() diagnosedOn?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class MedicationDto {
  @IsString() @MinLength(2) @MaxLength(200) name: string;
  @IsString() @IsOptional() @MaxLength(100) dose?: string;
  @IsString() @IsOptional() @MaxLength(100) route?: string;
  @IsString() @IsOptional() @MaxLength(200) frequency?: string;
  @IsString() @IsOptional() @MaxLength(300) reason?: string;
  @IsString() @IsOptional() @MaxLength(200) prescriber?: string;
  @IsDateString() @IsOptional() startDate?: string;
}

export class StopMedicationDto {
  @IsString() @MinLength(3) @MaxLength(500) reason: string;
}

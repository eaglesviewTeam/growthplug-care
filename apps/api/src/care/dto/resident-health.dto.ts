import { IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { APPOINTMENT_KINDS, APPOINTMENT_STATUSES, CARE_NOTE_CATEGORIES } from '@growthplug-care/shared-types';

export class CreateAppointmentDto {
  @IsUUID() residentId: string;
  @IsString() @MaxLength(160) title: string;
  @IsIn(APPOINTMENT_KINDS as unknown as string[]) kind: string;
  @IsDateString() startsAt: string;
  @IsString() @IsOptional() @MaxLength(200) location?: string;
  @IsString() @IsOptional() @MaxLength(160) withWhom?: string;
  @IsString() @IsOptional() @MaxLength(1000) notes?: string;
}

export class UpdateAppointmentDto {
  @IsIn(APPOINTMENT_STATUSES as unknown as string[]) status: string;
  @IsString() @IsOptional() @MaxLength(1000) outcome?: string;
}

export class ListAppointmentsDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsIn(['upcoming', 'past']) @IsOptional() when?: string;
}

export class CreateCareNoteDto {
  @IsUUID() residentId: string;
  @IsIn(CARE_NOTE_CATEGORIES as unknown as string[]) category: string;
  @IsString() @MaxLength(4000) body: string;
}

export class ListCareNotesDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsIn(CARE_NOTE_CATEGORIES as unknown as string[]) @IsOptional() category?: string;
}

export class ListContactsDto {
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsString() @IsOptional() @MaxLength(100) search?: string;
}

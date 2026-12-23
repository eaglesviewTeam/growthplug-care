import { ArrayMaxSize, IsArray, IsBoolean, IsBooleanString, IsDateString, IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import {
  POWER_OF_ATTORNEY_TYPES,
  RESIDENT_ENTRY_CATEGORIES,
  RESIDENT_RESUSCITATION_STATUSES,
  RESIDENT_STATUSES,
} from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const resuscitation = RESIDENT_RESUSCITATION_STATUSES as unknown as string[];
const statuses = RESIDENT_STATUSES as unknown as string[];
const entryCategories = RESIDENT_ENTRY_CATEGORIES as unknown as string[];
const attorneyTypes = POWER_OF_ATTORNEY_TYPES as unknown as string[];

export class CreateResidentDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(1) @MaxLength(80) firstName: string;
  @IsString() @MinLength(1) @MaxLength(80) lastName: string;
  @IsString() @IsOptional() @MaxLength(80) preferredName?: string;
  @IsDateString() @IsOptional() dateOfBirth?: string;
  @IsString() @IsOptional() @MaxLength(40) gender?: string;
  /** Ten digits, spaces allowed. Stored encrypted. */
  @IsString() @IsOptional() @MaxLength(20) nhsNumber?: string;
  @IsDateString() @IsOptional() enquiryDate?: string;
  @IsString() @IsOptional() @MaxLength(120) fundingType?: string;
  @IsString() @IsOptional() @MaxLength(400) previousAddress?: string;
  @IsString() @IsOptional() @MaxLength(120) gpName?: string;
  @IsString() @IsOptional() @MaxLength(160) gpPractice?: string;
  @IsString() @IsOptional() @MaxLength(40) gpPhone?: string;
  @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(80, { each: true }) @IsOptional() allergies?: string[];
  @IsString() @IsOptional() @MaxLength(3000) medicalConditions?: string;
  @IsString() @IsOptional() @MaxLength(1000) mobility?: string;
  @IsString() @IsOptional() @MaxLength(1000) communicationNeeds?: string;
  @IsString() @IsOptional() @MaxLength(120) religion?: string;
  @IsString() @IsOptional() @MaxLength(1000) culturalNeeds?: string;
  @IsBoolean() @IsOptional() lackOfCapacity?: boolean;
  @IsBoolean() @IsOptional() dolsInPlace?: boolean;
  @IsDateString() @IsOptional() dolsExpiry?: string;
  @IsIn(resuscitation) @IsOptional() resuscitationStatus?: string;
  @IsUUID() @IsOptional() keyWorkerId?: string;
  @IsString() @IsOptional() @MaxLength(3000) notes?: string;
}

/** Everything except the home and the admission status, which have their own routes. An empty string clears a text field. */
export class UpdateResidentDto {
  @IsString() @MinLength(1) @MaxLength(80) @IsOptional() firstName?: string;
  @IsString() @MinLength(1) @MaxLength(80) @IsOptional() lastName?: string;
  @IsString() @IsOptional() @MaxLength(80) preferredName?: string;
  @IsDateString() @IsOptional() dateOfBirth?: string;
  @IsString() @IsOptional() @MaxLength(40) gender?: string;
  @IsString() @IsOptional() @MaxLength(20) nhsNumber?: string;
  @IsString() @IsOptional() @MaxLength(120) fundingType?: string;
  @IsString() @IsOptional() @MaxLength(400) previousAddress?: string;
  @IsString() @IsOptional() @MaxLength(120) gpName?: string;
  @IsString() @IsOptional() @MaxLength(160) gpPractice?: string;
  @IsString() @IsOptional() @MaxLength(40) gpPhone?: string;
  @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(80, { each: true }) @IsOptional() allergies?: string[];
  @IsString() @IsOptional() @MaxLength(3000) medicalConditions?: string;
  @IsString() @IsOptional() @MaxLength(1000) mobility?: string;
  @IsString() @IsOptional() @MaxLength(1000) communicationNeeds?: string;
  @IsString() @IsOptional() @MaxLength(120) religion?: string;
  @IsString() @IsOptional() @MaxLength(1000) culturalNeeds?: string;
  @IsBoolean() @IsOptional() lackOfCapacity?: boolean;
  @IsBoolean() @IsOptional() dolsInPlace?: boolean;
  @IsDateString() @IsOptional() dolsExpiry?: string;
  @IsIn(resuscitation) @IsOptional() resuscitationStatus?: string;
  @IsUUID() @IsOptional() keyWorkerId?: string;
  @IsString() @IsOptional() @MaxLength(3000) notes?: string;
}

export class ListResidentsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly roomId?: string;
  @IsUUID() @IsOptional() readonly keyWorkerId?: string;
  /** current = lives in the home, pending = admission being arranged, closed = left, declined or died. */
  @IsIn(['current', 'pending', 'closed']) @IsOptional() readonly group?: string;
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsBooleanString() @IsOptional() readonly dolsExpiring?: string;
}

export class TransitionDto {
  @IsIn(statuses) status: string;
  /** Why: required to decline or discharge. */
  @IsString() @IsOptional() @MaxLength(1000) reason?: string;
  /** Admission, discharge or death date. */
  @IsDateString() @IsOptional() date?: string;
  @IsUUID() @IsOptional() roomId?: string;
  /** Admit even though the readiness checks are not all met. Needs resident:close. */
  @IsString() @IsOptional() @MaxLength(1000) overrideReason?: string;
}

export class MoveRoomDto {
  @IsUUID() roomId: string;
  @IsString() @MinLength(3) @MaxLength(500) reason: string;
}

export class ContactDto {
  @IsString() @MinLength(1) @MaxLength(160) name: string;
  @IsString() @IsOptional() @MaxLength(80) relationship?: string;
  @IsString() @IsOptional() @MaxLength(40) phone?: string;
  @IsEmail() @IsOptional() @MaxLength(200) email?: string;
  @IsBoolean() @IsOptional() isNextOfKin?: boolean;
  @IsBoolean() @IsOptional() isEmergencyContact?: boolean;
  @IsBoolean() @IsOptional() hasLastingPowerOfAttorney?: boolean;
  @IsIn(attorneyTypes) @IsOptional() powerOfAttorneyType?: string;
  @IsString() @IsOptional() @MaxLength(1000) notes?: string;
}

export class UpdateContactDto {
  @IsString() @MinLength(1) @MaxLength(160) @IsOptional() name?: string;
  @IsString() @IsOptional() @MaxLength(80) relationship?: string;
  @IsString() @IsOptional() @MaxLength(40) phone?: string;
  @IsString() @IsOptional() @MaxLength(200) email?: string;
  @IsBoolean() @IsOptional() isNextOfKin?: boolean;
  @IsBoolean() @IsOptional() isEmergencyContact?: boolean;
  @IsBoolean() @IsOptional() hasLastingPowerOfAttorney?: boolean;
  @IsString() @IsOptional() @MaxLength(80) powerOfAttorneyType?: string;
  @IsString() @IsOptional() @MaxLength(1000) notes?: string;
}

export class AddEntryDto {
  @IsIn(entryCategories) category: string;
  @IsString() @MinLength(3) @MaxLength(4000) body: string;
  @IsDateString() @IsOptional() occurredAt?: string;
  @IsBoolean() @IsOptional() isConfidential?: boolean;
}

export class ListEntriesDto extends PaginationOptionsDto {
  @IsIn(entryCategories) @IsOptional() readonly category?: string;
}

export class StatsQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class OccupancyQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

/** The access history shows changes only unless the person asks to see every time the record was opened. */
export class ResidentAccessHistoryQueryDto extends PaginationOptionsDto {
  @IsIn(['changes', 'all']) @IsOptional() show?: string;
}

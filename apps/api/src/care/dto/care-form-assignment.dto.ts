import { IsBoolean, IsIn, IsObject, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { CARE_FORM_AUDIENCES, CARE_FORM_FREQUENCIES, type CareFormAnswers } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class ListFormAssignmentsDto extends PaginationOptionsDto {
  @IsIn(CARE_FORM_AUDIENCES as unknown as string[]) audience: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsString() @IsOptional() @MaxLength(80) readonly formKey?: string;
}

export class CreateFormAssignmentDto {
  @IsString() @MaxLength(80) formKey: string;
  @IsIn(CARE_FORM_AUDIENCES as unknown as string[]) audience: string;
  @IsUUID() @IsOptional() careHomeId?: string;
  /** One resident, or leave out for every resident the care home covers. */
  @IsUUID() @IsOptional() residentId?: string;
  /** One staff member, or leave out for all staff. */
  @IsUUID() @IsOptional() staffUserId?: string;
  @IsIn(CARE_FORM_FREQUENCIES as unknown as string[]) frequency: string;
  @Matches(DATE_ONLY) @IsOptional() startsOn?: string;
  @Matches(DATE_ONLY) @IsOptional() endsOn?: string;
}

export class UpdateFormAssignmentDto {
  @IsIn(CARE_FORM_FREQUENCIES as unknown as string[]) @IsOptional() frequency?: string;
  @Matches(DATE_ONLY) @IsOptional() startsOn?: string | null;
  @Matches(DATE_ONLY) @IsOptional() endsOn?: string | null;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class SubmitStaffFormDto {
  @IsObject() answers: CareFormAnswers;
}

import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CARE_NOTE_MAXIMUM_LENGTH } from '@growthplug-care/shared-types';

export class RewriteCareNoteDto {
  @IsString() @MinLength(3) @MaxLength(CARE_NOTE_MAXIMUM_LENGTH) text: string;
  @IsUUID() @IsOptional() residentId?: string;
}

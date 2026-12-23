import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';
import { BUDDY_CONTACT_CHANNELS } from '@growthplug-care/shared-types';

export class CareHomeLinkDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)) @IsString() @MinLength(1) @MaxLength(80) label: string;
  /** Only web addresses: a link that runs a script or opens a file is refused. */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)) @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) @MaxLength(500) url: string;
}

export class AddBuddyNoteDto {
  @IsDateString() occurredOn: string;
  @IsIn(BUDDY_CONTACT_CHANNELS as unknown as string[]) channel: string;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)) @IsString() @MinLength(2) @MaxLength(2000) note: string;
}

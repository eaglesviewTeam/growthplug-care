import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsString, IsUrl, IsUUID, MaxLength, MinLength } from 'class-validator';
import { ATTACHABLE_RECORD_TYPES, LINKED_URL_TITLE_LENGTH } from '../constants/evidence.constants';

export class AttachmentTargetDto {
  @IsIn(ATTACHABLE_RECORD_TYPES) entityType: string;
  @IsUUID() entityId: string;
}

export class LinkFilesDto extends AttachmentTargetDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(40) @IsUUID(undefined, { each: true }) evidenceIds: string[];
}

export class UnlinkFileDto extends AttachmentTargetDto {
  @IsUUID() evidenceId: string;
}

export class AddUrlDto extends AttachmentTargetDto {
  @IsString() @MinLength(2) @MaxLength(LINKED_URL_TITLE_LENGTH) title: string;
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true }) @MaxLength(2000) url: string;
}

import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { QUESTION_MAX_LENGTH } from '../constants/assistant.constants';

export class AskAssistantDto {
  @IsString() @MinLength(3) @MaxLength(QUESTION_MAX_LENGTH) question: string;
  /** Limits what the assistant looks at to one care home. */
  @IsUUID() @IsOptional() careHomeId?: string;
}

export class ListAssistantHistoryDto extends PaginationOptionsDto {}

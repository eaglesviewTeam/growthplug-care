import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AI_DRAFT_PURPOSES } from '@growthplug-care/shared-types';
import { AI_DRAFT_MAX_CHARACTERS } from '../constants/ai-draft.constants';

export class AiDraftDto {
  @IsIn(AI_DRAFT_PURPOSES as unknown as string[]) purpose: string;
  @IsString() @MinLength(3) @MaxLength(200) title: string;
  @IsString() @IsOptional() @MaxLength(AI_DRAFT_MAX_CHARACTERS) details?: string;
  @IsString() @IsOptional() @MaxLength(1000) instruction?: string;
  @IsString() @IsOptional() @MaxLength(100) fieldLabel?: string;
}

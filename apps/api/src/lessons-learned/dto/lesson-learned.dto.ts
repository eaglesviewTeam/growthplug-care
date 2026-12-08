import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { LESSON_SHARE_SCOPES, LESSON_SOURCE_GROUPS, LESSON_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class CreateLessonDto {
  @IsString() @MinLength(3) @MaxLength(200) title: string;
  @IsString() @MinLength(3) @MaxLength(10000) whatHappened: string;
  @IsString() @MinLength(3) @MaxLength(10000) whatWeLearned: string;
  @IsString() @IsOptional() @MaxLength(10000) whatWeWillChange?: string;
  /** When given, the home and source come from the action. */
  @IsUUID() @IsOptional() correctiveActionId?: string;
  /** Needed when there is no action. Leave out for a lesson for every home. */
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsIn(LESSON_SOURCE_GROUPS as unknown as string[]) @IsOptional() sourceGroup?: string;
  @IsIn(LESSON_SHARE_SCOPES as unknown as string[]) @IsOptional() shareScope?: string;
}

export class UpdateLessonDto {
  @IsString() @IsOptional() @MinLength(3) @MaxLength(200) title?: string;
  @IsString() @IsOptional() @MinLength(3) @MaxLength(10000) whatHappened?: string;
  @IsString() @IsOptional() @MinLength(3) @MaxLength(10000) whatWeLearned?: string;
  @IsString() @IsOptional() @MaxLength(10000) whatWeWillChange?: string;
  @IsIn(LESSON_SOURCE_GROUPS as unknown as string[]) @IsOptional() sourceGroup?: string;
  @IsIn(LESSON_SHARE_SCOPES as unknown as string[]) @IsOptional() shareScope?: string;
}

export class ListLessonsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly correctiveActionId?: string;
  @IsIn(LESSON_SOURCE_GROUPS as unknown as string[]) @IsOptional() readonly sourceGroup?: string;
  @IsIn(LESSON_STATUSES as unknown as string[]) @IsOptional() readonly lessonStatus?: string;
}

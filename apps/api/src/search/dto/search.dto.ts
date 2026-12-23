import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from '@growthplug-care/shared-types';

export class SearchQueryDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)) @IsString() @MinLength(SEARCH_MIN_LENGTH) @MaxLength(SEARCH_MAX_LENGTH) q: string;
}

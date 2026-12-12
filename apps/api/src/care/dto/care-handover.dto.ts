import { ArrayMaxSize, IsArray, IsBoolean, IsBooleanString, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class CreateHandoverDto {
  @IsUUID() careHomeId: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsString() @MinLength(3) @MaxLength(4000) note: string;
  /** The residents cared for on the shift. */
  @IsArray() @ArrayMaxSize(100) @IsUUID('all', { each: true }) @IsOptional() attendedResidentIds?: string[];
  @IsBoolean() @IsOptional() isImportant?: boolean;
}

export class ListHandoversDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly residentId?: string;
  @IsBooleanString() @IsOptional() readonly unread?: string;
}

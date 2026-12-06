import { IsBoolean, IsBooleanString, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class CreateHandoverDto {
  @IsUUID() careHomeId: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsString() @MinLength(3) @MaxLength(4000) note: string;
  @IsBoolean() @IsOptional() isImportant?: boolean;
}

export class ListHandoversDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly residentId?: string;
  @IsBooleanString() @IsOptional() readonly unread?: string;
}

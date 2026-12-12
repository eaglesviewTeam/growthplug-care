import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class ListMedicationsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly residentId?: string;
  @IsString() @IsOptional() @MaxLength(120) readonly search?: string;
  @IsIn(['current', 'stopped']) @IsOptional() readonly state?: string;
}

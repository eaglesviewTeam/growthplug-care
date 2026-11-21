import { IsOptional, IsString } from 'class-validator';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class ListAuditLogsDto extends PaginationOptionsDto {
  @IsString()
  @IsOptional()
  readonly entityType?: string;

  @IsString()
  @IsOptional()
  readonly careHomeId?: string;
}

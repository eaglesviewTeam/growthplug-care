import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { OVERSIGHT_KINDS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class ListCareResidentsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class OversightQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class OversightItemsQueryDto extends PaginationOptionsDto {
  @IsIn(OVERSIGHT_KINDS as unknown as string[]) kind: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

import { IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { STAFF_CHECK_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class ListStaffChecksDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class SaveStaffCheckDto {
  @IsIn(STAFF_CHECK_STATUSES as unknown as string[]) status: string;
  @IsDateString() @IsOptional() completedOn?: string;
  @IsDateString() @IsOptional() expiresOn?: string;
  @IsString() @IsOptional() @MaxLength(120) reference?: string;
  @IsString() @IsOptional() @MaxLength(1000) note?: string;
}

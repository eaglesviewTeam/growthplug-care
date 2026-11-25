import { IsIn, IsOptional } from 'class-validator';
import { NOTIFICATION_CATEGORIES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class ListNotificationsDto extends PaginationOptionsDto {
  /** One of the notification categories; leave out for everything. */
  @IsIn(NOTIFICATION_CATEGORIES as unknown as string[]) @IsOptional() readonly category?: string;
}

import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { NOTIFICATION_CATEGORIES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

/** Narrows notifications to one care home. Those about a care home show only for it; those about everyone always show. */
export class NotificationHomeQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

export class ListNotificationsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  /** One of the notification categories; leave out for everything. */
  @IsIn(NOTIFICATION_CATEGORIES as unknown as string[]) @IsOptional() readonly category?: string;
}

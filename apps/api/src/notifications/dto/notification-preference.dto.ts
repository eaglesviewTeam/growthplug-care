import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, ValidateNested } from 'class-validator';
import { NOTIFICATION_CATEGORIES } from '@growthplug-care/shared-types';

export class NotificationPreferenceItemDto {
  @IsIn(NOTIFICATION_CATEGORIES as unknown as string[]) readonly category!: string;
  @IsBoolean() readonly inApp!: boolean;
  @IsBoolean() readonly email!: boolean;
}

export class SavePreferencesDto {
  @IsArray() @ArrayMaxSize(NOTIFICATION_CATEGORIES.length) @ValidateNested({ each: true }) @Type(() => NotificationPreferenceItemDto)
  readonly preferences!: NotificationPreferenceItemDto[];
}

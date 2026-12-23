import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ANNOUNCEMENT_CATEGORIES, ANNOUNCEMENT_LIMITS, SUPPORT_RESOURCE_KINDS, SUPPORT_RESOURCE_LIMITS } from '@growthplug-care/shared-types';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class SaveAnnouncementDto {
  @Transform(trim) @IsString() @MinLength(ANNOUNCEMENT_LIMITS.titleMin) @MaxLength(ANNOUNCEMENT_LIMITS.titleMax) title: string;
  @Transform(trim) @IsString() @MinLength(ANNOUNCEMENT_LIMITS.bodyMin) @MaxLength(ANNOUNCEMENT_LIMITS.bodyMax) body: string;
  @IsIn(ANNOUNCEMENT_CATEGORIES as unknown as string[]) category: string;
  @IsBoolean() isPublished: boolean;
}

export class SaveSupportResourceDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(SUPPORT_RESOURCE_LIMITS.titleMax) title: string;
  @Transform(trim) @IsString() @IsOptional() @MaxLength(SUPPORT_RESOURCE_LIMITS.descriptionMax) description?: string | null;
  /** Only web addresses: a link that runs a script is refused. */
  @Transform(trim) @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) @MaxLength(SUPPORT_RESOURCE_LIMITS.urlMax) url: string;
  @IsIn(SUPPORT_RESOURCE_KINDS as unknown as string[]) kind: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(10_000) sortOrder: number;
  @IsBoolean() isPublished: boolean;
}

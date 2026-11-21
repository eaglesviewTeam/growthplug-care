import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { RECORD_STATUSES } from '@growthplug-care/shared-types';

export class CreateRegionDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;

  @IsString()
  @Matches(/^[A-Za-z0-9-]{2,12}$/, { message: 'Code must be 2–12 letters, numbers or hyphens.' })
  code: string;

  @IsString() @IsOptional() @MaxLength(500) description?: string;
  @IsUUID() @IsOptional() managerId?: string;
}

export class UpdateRegionDto {
  @IsString() @IsOptional() @MinLength(2) @MaxLength(120) name?: string;
  @IsString() @IsOptional() @MaxLength(500) description?: string;
  @IsUUID() @IsOptional() managerId?: string | null;
  @IsIn(RECORD_STATUSES as unknown as string[]) @IsOptional() status?: (typeof RECORD_STATUSES)[number];
}

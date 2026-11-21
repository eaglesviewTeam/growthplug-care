import { ArrayUnique, IsArray, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ALL_PERMISSION_KEYS } from '@growthplug-care/shared-types';

export class CreateRoleDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  @IsString() @IsOptional() @MaxLength(300) description?: string;

  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_PERMISSION_KEYS, { each: true })
  permissions: string[];
}

export class UpdateRoleDto {
  @IsString() @IsOptional() @MinLength(2) @MaxLength(80) name?: string;
  @IsString() @IsOptional() @MaxLength(300) description?: string;

  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_PERMISSION_KEYS, { each: true })
  @IsOptional()
  permissions?: string[];
}

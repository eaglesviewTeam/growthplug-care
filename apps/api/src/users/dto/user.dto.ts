import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { EMPLOYMENT_STATUSES, SCOPE_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class AssignmentDto {
  @IsUUID() roleId: string;
  @IsIn(SCOPE_TYPES as unknown as string[]) scopeType: (typeof SCOPE_TYPES)[number];
  @IsUUID() @IsOptional() regionId?: string;
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsOptional() readOnly?: boolean;
  @IsDateString() @IsOptional() expiresAt?: string;
}

export class UserDetailsDto {
  @IsString() @MinLength(1) @MaxLength(80) firstName: string;
  @IsString() @IsOptional() @MaxLength(80) middleName?: string;
  @IsString() @MinLength(1) @MaxLength(80) lastName: string;
  @IsString() @IsOptional() @MaxLength(40) phone?: string;
  @IsString() @IsOptional() @MaxLength(40) employeeId?: string;
  @IsString() @IsOptional() @MaxLength(120) jobTitle?: string;
  @IsUUID() @IsOptional() departmentId?: string;
  @IsUUID() @IsOptional() reportingManagerId?: string;
  @IsIn(EMPLOYMENT_STATUSES as unknown as string[]) @IsOptional() employmentStatus?: (typeof EMPLOYMENT_STATUSES)[number];
}

export class InviteUserDto extends UserDetailsDto {
  @IsEmail() email: string;

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => AssignmentDto)
  assignments: AssignmentDto[];
}

export class UpdateUserDto {
  @IsString() @IsOptional() @MinLength(1) @MaxLength(80) firstName?: string;
  @IsString() @IsOptional() @MaxLength(80) middleName?: string;
  @IsString() @IsOptional() @MinLength(1) @MaxLength(80) lastName?: string;
  @IsString() @IsOptional() @MaxLength(40) phone?: string;
  @IsString() @IsOptional() @MaxLength(40) employeeId?: string;
  @IsString() @IsOptional() @MaxLength(120) jobTitle?: string;
  @IsUUID() @IsOptional() departmentId?: string | null;
  @IsUUID() @IsOptional() reportingManagerId?: string | null;
  @IsIn(EMPLOYMENT_STATUSES as unknown as string[]) @IsOptional() employmentStatus?: (typeof EMPLOYMENT_STATUSES)[number];
}

export class ListUsersDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly roleId?: string;
}

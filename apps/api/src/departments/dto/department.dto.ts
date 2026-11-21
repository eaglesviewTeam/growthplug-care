import { IsBoolean, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class CreateDepartmentDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;

  @IsString()
  @Matches(/^[A-Za-z0-9-]{2,12}$/, { message: 'Code must be 2–12 letters, numbers or hyphens.' })
  code: string;

  @IsString() @IsOptional() @MaxLength(500) description?: string;
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() managerId?: string;
}

export class UpdateDepartmentDto {
  @IsString() @IsOptional() @MinLength(2) @MaxLength(120) name?: string;
  @IsString() @IsOptional() @MaxLength(500) description?: string;
  @IsUUID() @IsOptional() managerId?: string | null;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class ListDepartmentsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

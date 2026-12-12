import { IsBoolean, IsNumber, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateReadingCategoryDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  @IsString() @IsOptional() @MaxLength(20) unit?: string;
  @IsBoolean() @IsOptional() isNumeric?: boolean;
  @IsNumber() @IsOptional() normalMin?: number;
  @IsNumber() @IsOptional() normalMax?: number;
  @IsUUID() @IsOptional() careHomeId?: string;
}

export class UpdateReadingCategoryDto {
  @IsString() @MinLength(2) @MaxLength(80) @IsOptional() name?: string;
  @IsString() @IsOptional() @MaxLength(20) unit?: string;
  @IsNumber() @IsOptional() normalMin?: number | null;
  @IsNumber() @IsOptional() normalMax?: number | null;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

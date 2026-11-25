import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsObject, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { IMPORT_ENTITIES, IMPORT_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class CreateImportDto {
  @IsIn(IMPORT_ENTITIES as unknown as string[]) readonly entity!: string;

  /** Multipart fields arrive as text. */
  @Transform(({ value }) => (value === '' || value === undefined ? undefined : Number(value)))
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  @IsOptional()
  readonly expectedTotal?: number;

  /** The worksheet to read from an Excel file; the first sheet with records when left out. */
  @IsString() @MaxLength(120) @IsOptional()
  readonly sheet?: string;
}

export class InspectImportDto {
  /** The worksheet to read from an Excel file; the first sheet with records when left out. */
  @IsString() @MaxLength(120) @IsOptional() readonly sheet?: string;
}

export class RollbackImportDto {
  @IsString() @MinLength(10) @MaxLength(1000) readonly reason!: string;
}

export class TemplateQueryDto {
  @IsIn(['csv', 'xlsx']) @IsOptional() readonly format?: string;
  @IsString() @IsOptional() readonly example?: string;
}

export class ListImportsDto extends PaginationOptionsDto {
  @IsIn(IMPORT_ENTITIES as unknown as string[]) @IsOptional() readonly entity?: string;
}

export class ListImportRowsDto extends PaginationOptionsDto {
  /** VALID, INVALID, IMPORTED or SKIPPED; checked in the service. */
  @IsString() @IsOptional() readonly status?: string;
}

export class SaveMappingDto {
  /** Target field key → source column header. */
  @IsObject() readonly mapping!: Record<string, string>;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  @IsOptional()
  readonly expectedTotal?: number;
}

export class RejectImportDto {
  @IsString() @MinLength(3) @MaxLength(1000) readonly reason!: string;
}

export class SignOffDto {
  @IsString() @MinLength(3) @MaxLength(2000) readonly notes!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  @IsOptional()
  readonly expectedTotal?: number;
}

export const IMPORT_STATUS_VALUES = IMPORT_STATUSES as readonly string[];

import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBooleanString, IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { OBSERVATION_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const types = OBSERVATION_TYPES as unknown as string[];

export class ObservationEntryDto {
  @IsIn(types) type: string;
  /** Vitals only: which measurement this is (mmHg, bpm, °C, %, breaths/min). */
  @IsString() @IsOptional() @MaxLength(20) unit?: string;
  @IsNumber() @IsOptional() valueNumber?: number;
  @IsNumber() @IsOptional() valueSecondary?: number;
  @IsString() @IsOptional() @MaxLength(500) valueText?: string;
  @IsString() @IsOptional() @MaxLength(1000) note?: string;
  /** One of the home's own kinds of reading. The type is then OTHER. */
  @IsUUID() @IsOptional() categoryId?: string;
  /** Observations are never edited. To correct one, record a new entry that names the old one here. */
  @IsUUID() @IsOptional() correctsObservationId?: string;
}

export class RecordObservationsDto {
  @IsUUID() residentId: string;
  @IsDateString() @IsOptional() recordedAt?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => ObservationEntryDto) entries: ObservationEntryDto[];
}

export class ListObservationsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly residentId?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(types) @IsOptional() readonly type?: string;
  @IsBooleanString() @IsOptional() readonly flagged?: string;
}

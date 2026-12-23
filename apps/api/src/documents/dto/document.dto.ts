import { Transform, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsBooleanString, IsDateString, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { DOCUMENT_CONFIDENTIALITIES, DOCUMENT_KINDS } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const kinds = DOCUMENT_KINDS as unknown as string[];
const confidentialities = DOCUMENT_CONFIDENTIALITIES as unknown as string[];

/** Multipart forms send everything as text, so booleans and numbers are converted here. */
const toBoolean = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);
const toJson = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

export class CreateDocumentDto {
  @IsString() @MinLength(3) @MaxLength(200) title: string;
  @IsString() @IsOptional() @MaxLength(4000) description?: string;
  @IsIn(kinds) @IsOptional() kind?: string;
  @IsUUID() categoryId: string;
  /** Leave out for a document that applies to the whole organisation. */
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsIn(confidentialities) @IsOptional() confidentiality?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(120) @IsOptional() reviewFrequencyMonths?: number;
  @Transform(toBoolean) @IsBoolean() @IsOptional() requiresAcknowledgement?: boolean;
  @Transform(toBoolean) @IsBoolean() @IsOptional() mustReadToEnd?: boolean;
  @Type(() => Number) @IsInt() @Min(1) @Max(180) @IsOptional() acknowledgementDueDays?: number;
  @Transform(toJson) @IsObject() @IsOptional() audience?: Record<string, unknown>;
  @IsString() @IsOptional() @MaxLength(40) versionLabel?: string;
  @IsString() @IsOptional() @MaxLength(1000) changeSummary?: string;
  @IsDateString() @IsOptional() effectiveDate?: string;
  @IsDateString() @IsOptional() reviewDate?: string;
  @IsDateString() @IsOptional() expiryDate?: string;
}

export class UpdateDocumentDto {
  @IsString() @MinLength(3) @MaxLength(200) @IsOptional() title?: string;
  @IsString() @IsOptional() @MaxLength(4000) description?: string;
  @IsIn(kinds) @IsOptional() kind?: string;
  @IsUUID() @IsOptional() categoryId?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsIn(confidentialities) @IsOptional() confidentiality?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(120) @IsOptional() reviewFrequencyMonths?: number;
  @IsBoolean() @IsOptional() requiresAcknowledgement?: boolean;
  @IsBoolean() @IsOptional() mustReadToEnd?: boolean;
  @Type(() => Number) @IsInt() @Min(1) @Max(180) @IsOptional() acknowledgementDueDays?: number;
  @IsObject() @IsOptional() audience?: Record<string, unknown>;
  /** The three dates belong to the version people read now, so they can be corrected without uploading again. An empty string clears one. */
  @ValidateIf((_, value) => value !== '') @IsDateString() @IsOptional() effectiveDate?: string;
  @ValidateIf((_, value) => value !== '') @IsDateString() @IsOptional() reviewDate?: string;
  @ValidateIf((_, value) => value !== '') @IsDateString() @IsOptional() expiryDate?: string;
}

export class AddVersionDto {
  /** Bump the first number (2.0) instead of the second (1.1). */
  @Transform(toBoolean) @IsBoolean() @IsOptional() majorChange?: boolean;
  @IsString() @IsOptional() @MaxLength(40) versionLabel?: string;
  @IsString() @IsOptional() @MaxLength(1000) changeSummary?: string;
  @IsDateString() @IsOptional() effectiveDate?: string;
  @IsDateString() @IsOptional() reviewDate?: string;
  @IsDateString() @IsOptional() expiryDate?: string;
}

export class DecideVersionDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class RejectVersionDto {
  @IsString() @MinLength(3) @MaxLength(2000) comments: string;
}

export class ArchiveDocumentDto {
  @IsString() @MinLength(3) @MaxLength(1000) reason: string;
}

export class ListDocumentsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly categoryId?: string;
  @IsUUID() @IsOptional() readonly ownerId?: string;
  @IsIn(kinds) @IsOptional() readonly kind?: string;
  @IsIn(confidentialities) @IsOptional() readonly confidentiality?: string;
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsBooleanString() @IsOptional() readonly reviewDue?: string;
  @IsBooleanString() @IsOptional() readonly expiring?: string;
  @IsBooleanString() @IsOptional() readonly pendingApproval?: string;
}

export class ListMyAcknowledgementsDto extends PaginationOptionsDto {}

export class SaveCategoryDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  @IsString() @IsOptional() @MaxLength(400) description?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(1000) @IsOptional() sortOrder?: number;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class AudienceDto {
  @IsBoolean() @IsOptional() allStaff?: boolean;
  @IsArray() @IsString({ each: true }) @IsOptional() jobTitles?: string[];
  @IsArray() @IsUUID('all', { each: true }) @IsOptional() departmentIds?: string[];
  @IsArray() @IsString({ each: true }) @IsOptional() roleKeys?: string[];
  @IsArray() @IsUUID('all', { each: true }) @IsOptional() careHomeIds?: string[];
}

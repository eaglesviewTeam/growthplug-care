import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { VERIFICATION_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { EVIDENCE_LINK_TYPES } from '../constants/evidence.constants';

export class UploadEvidenceDto {
  @IsString() @MinLength(2) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(80) category?: string;
  @IsString() @IsOptional() @MaxLength(500) description?: string;
  @IsUUID() @IsOptional() careHomeId?: string;
  /** Comma-separated care home ids, to file the same evidence against several homes at once. */
  @IsString() @IsOptional() @MaxLength(4000) careHomeIds?: string;
  @IsIn(EVIDENCE_LINK_TYPES as unknown as string[]) @IsOptional() linkedEntityType?: string;
  @IsUUID() @IsOptional() linkedEntityId?: string;
  @IsDateString() @IsOptional() evidenceDate?: string;
  @IsDateString() @IsOptional() validFrom?: string;
  @IsDateString() @IsOptional() expiryDate?: string;
  @IsString() @IsOptional() @MaxLength(80) source?: string;
  /** When a photo was taken on the device, and where. Arrives as text in a form upload. */
  @IsDateString() @IsOptional() capturedAt?: string;
  @Type(() => Number) @IsNumber() @Min(-90) @Max(90) @IsOptional() latitude?: number;
  @Type(() => Number) @IsNumber() @Min(-180) @Max(180) @IsOptional() longitude?: number;
  /** Comma-separated CQC domains, because the file arrives in a form upload. */
  @IsString() @IsOptional() @MaxLength(80) domains?: string;
}

export class VerifyEvidenceDto {
  @IsIn(VERIFICATION_STATUSES as unknown as string[]) status: (typeof VERIFICATION_STATUSES)[number];
}

export class ListEvidenceDto extends PaginationOptionsDto {
  @IsString() @IsOptional() readonly linkedEntityType?: string;
  @IsUUID() @IsOptional() readonly linkedEntityId?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

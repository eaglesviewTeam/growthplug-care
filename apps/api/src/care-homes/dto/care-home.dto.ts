import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsDateString, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateIf, ValidateNested } from 'class-validator';
import { CARE_HOME_LINK_LIMIT, HOME_OPERATING_STATUSES, HOME_REGISTRATION_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { CareHomeLinkDto } from './care-home-extras.dto';

export class CareHomeDetailsDto {
  @IsUUID() @IsOptional() regionId?: string | null;
  @IsString() @IsOptional() @MaxLength(80) locationRegistration?: string;
  @IsString() @IsOptional() @MaxLength(160) registeredProvider?: string;
  @IsUUID() @IsOptional() homeManagerId?: string | null;
  @IsUUID() @IsOptional() deputyManagerId?: string | null;
  @IsString() @IsOptional() @MaxLength(300) address?: string;
  @IsString() @IsOptional() @MaxLength(20) postcode?: string;
  @IsString() @IsOptional() @MaxLength(40) phone?: string;
  @IsEmail() @IsOptional() email?: string;
  @IsString() @IsOptional() @MaxLength(80) homeType?: string;
  @IsString() @IsOptional() @MaxLength(80) serviceType?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(1000) @IsOptional() registeredBeds?: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(1000) @IsOptional() operationalBeds?: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(1000) @IsOptional() currentOccupancy?: number;
  @IsDateString() @IsOptional() registrationDate?: string;
  @IsIn(HOME_REGISTRATION_STATUSES as unknown as string[]) @IsOptional() registrationStatus?: (typeof HOME_REGISTRATION_STATUSES)[number];
  @IsDateString() @IsOptional() openingDate?: string;
  @IsIn(HOME_OPERATING_STATUSES as unknown as string[]) @IsOptional() operatingStatus?: (typeof HOME_OPERATING_STATUSES)[number];
  @IsString() @IsOptional() @MaxLength(60) timezone?: string;
  /** The person the CQC sends to work with the home on an inspection. An empty value clears it. */
  @IsString() @IsOptional() @MaxLength(160) inspectionBuddyName?: string;
  @IsString() @IsOptional() @MaxLength(40) inspectionBuddyPhone?: string;
  @ValidateIf((_, value) => value !== '' && value !== undefined) @IsEmail() @MaxLength(200) @IsOptional() inspectionBuddyEmail?: string;
  /** The home's web pages. When sent, this list replaces the existing one. */
  @IsArray() @ArrayMaxSize(CARE_HOME_LINK_LIMIT) @ValidateNested({ each: true }) @Type(() => CareHomeLinkDto) @IsOptional() links?: CareHomeLinkDto[];
}

export class CreateCareHomeDto extends CareHomeDetailsDto {
  @IsString() @MinLength(2) @MaxLength(160) name: string;

  @IsString()
  @Matches(/^[A-Za-z0-9-]{2,12}$/, { message: 'Code must be 2–12 letters, numbers or hyphens.' })
  code: string;
}

export class UpdateCareHomeDto extends CareHomeDetailsDto {
  @IsString() @IsOptional() @MinLength(2) @MaxLength(160) name?: string;
}

export class ListCareHomesDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly regionId?: string;
}

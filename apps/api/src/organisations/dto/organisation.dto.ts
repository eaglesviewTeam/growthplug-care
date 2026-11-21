import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ORGANISATION_STATUSES, SUBSCRIPTION_PACKAGES, MODULE_KEYS } from '@growthplug-care/shared-types';

export class OrganisationDetailsDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  legalName: string;

  @IsString() @IsOptional() @MaxLength(160) tradingName?: string;
  @IsString() @IsOptional() @MaxLength(60) registrationNumber?: string;
  @IsString() @IsOptional() @MaxLength(60) providerRegistration?: string;
  @IsString() @IsOptional() @MaxLength(400) registeredAddress?: string;

  @IsEmail()
  contactEmail: string;

  @IsString() @IsOptional() @MaxLength(40) contactPhone?: string;
  @IsUrl({ require_protocol: false }) @IsOptional() website?: string;
  @IsString() @IsOptional() @MaxLength(60) timezone?: string;
  @IsString() @IsOptional() @MaxLength(20) defaultLanguage?: string;
}

export class FirstAdministratorDto {
  @IsString() @MinLength(1) @MaxLength(80) firstName: string;
  @IsString() @MinLength(1) @MaxLength(80) lastName: string;
  @IsEmail() email: string;
}

export class CreateOrganisationDto extends OrganisationDetailsDto {
  @IsIn(SUBSCRIPTION_PACKAGES as unknown as string[])
  @IsOptional()
  subscriptionPackage?: (typeof SUBSCRIPTION_PACKAGES)[number];

  @ValidateNested()
  @Type(() => FirstAdministratorDto)
  administrator: FirstAdministratorDto;
}

export class UpdateOrganisationDto {
  @IsString() @IsOptional() @MinLength(2) @MaxLength(160) legalName?: string;
  @IsString() @IsOptional() @MaxLength(160) tradingName?: string;
  @IsString() @IsOptional() @MaxLength(60) registrationNumber?: string;
  @IsString() @IsOptional() @MaxLength(60) providerRegistration?: string;
  @IsString() @IsOptional() @MaxLength(400) registeredAddress?: string;
  @IsEmail() @IsOptional() contactEmail?: string;
  @IsString() @IsOptional() @MaxLength(40) contactPhone?: string;
  @IsString() @IsOptional() @MaxLength(200) website?: string;
  @IsString() @IsOptional() @MaxLength(60) timezone?: string;
  @IsString() @IsOptional() @MaxLength(20) defaultLanguage?: string;
}

export class UpdateOrganisationStatusDto {
  @IsEnum(Object.fromEntries(ORGANISATION_STATUSES.map((status) => [status, status])))
  status: (typeof ORGANISATION_STATUSES)[number];
}

export class UpdateOrganisationModulesDto {
  @IsArray()
  @IsIn(MODULE_KEYS as unknown as string[], { each: true })
  enabledModules: string[];
}

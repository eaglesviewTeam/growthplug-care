import { IsBoolean, IsEmail, IsIn, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { SUBSCRIPTION_PACKAGES } from '@growthplug-care/shared-types';

export class UpdateOrganisationPackageDto {
  @IsIn(SUBSCRIPTION_PACKAGES as unknown as string[])
  subscriptionPackage: (typeof SUBSCRIPTION_PACKAGES)[number];
}

export class ResendInvitationDto {
  @IsUUID()
  userId: string;
}

export class CreatePlatformAdminDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;
  @IsEmail() email: string;
}

export class SetPlatformAdminActiveDto {
  @IsBoolean() isActive: boolean;
}

import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsBooleanString, IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { ACKNOWLEDGEMENT_METHODS, COMPLIMENT_NATURES, FEEDBACK_CHANNELS, FEEDBACK_PROVIDER_TYPES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class CreateComplimentDto {
  @IsUUID() careHomeId: string;
  @IsIn(FEEDBACK_PROVIDER_TYPES as unknown as string[]) providerType: string;
  @IsString() @IsOptional() @MaxLength(160) providerName?: string;
  @IsString() @IsOptional() @MaxLength(200) providerContact?: string;
  @IsDateString() receivedAt: string;
  @IsUUID() @IsOptional() residentId?: string;
  /** Defaults to the person recording it. */
  @IsUUID() @IsOptional() receivedById?: string;
  @IsIn(FEEDBACK_CHANNELS as unknown as string[]) channel: string;
  @IsIn(COMPLIMENT_NATURES as unknown as string[]) nature: string;
  @IsString() @MinLength(3) @MaxLength(10000) details: string;
  @IsString() @IsOptional() @MaxLength(5000) actionsTaken?: string;
  @IsArray() @ArrayUnique() @ArrayMaxSize(50) @IsUUID('all', { each: true }) @IsOptional() staffIds?: string[];
  @IsBoolean() @IsOptional() shareWithTeam?: boolean;
  @IsBoolean() @IsOptional() staffRecognition?: boolean;
  @IsBoolean() @IsOptional() acknowledged?: boolean;
  @IsDateString() @IsOptional() acknowledgedAt?: string;
  @IsIn(ACKNOWLEDGEMENT_METHODS as unknown as string[]) @IsOptional() acknowledgementMethod?: string;
}

export class UpdateComplimentDto {
  @IsIn(FEEDBACK_PROVIDER_TYPES as unknown as string[]) @IsOptional() providerType?: string;
  @IsString() @IsOptional() @MaxLength(160) providerName?: string;
  @IsString() @IsOptional() @MaxLength(200) providerContact?: string;
  @IsDateString() @IsOptional() receivedAt?: string;
  @IsUUID() @IsOptional() residentId?: string;
  @IsUUID() @IsOptional() receivedById?: string;
  @IsIn(FEEDBACK_CHANNELS as unknown as string[]) @IsOptional() channel?: string;
  @IsIn(COMPLIMENT_NATURES as unknown as string[]) @IsOptional() nature?: string;
  @IsString() @IsOptional() @MinLength(3) @MaxLength(10000) details?: string;
  @IsString() @IsOptional() @MaxLength(5000) actionsTaken?: string;
  @IsArray() @ArrayUnique() @ArrayMaxSize(50) @IsUUID('all', { each: true }) @IsOptional() staffIds?: string[];
  @IsBoolean() @IsOptional() shareWithTeam?: boolean;
  @IsBoolean() @IsOptional() staffRecognition?: boolean;
  @IsBoolean() @IsOptional() acknowledged?: boolean;
  @IsDateString() @IsOptional() acknowledgedAt?: string;
  @IsIn(ACKNOWLEDGEMENT_METHODS as unknown as string[]) @IsOptional() acknowledgementMethod?: string;
}

export class ListComplimentsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(COMPLIMENT_NATURES as unknown as string[]) @IsOptional() readonly nature?: string;
  @IsBooleanString() @IsOptional() readonly unacknowledged?: string;
  @IsUUID() @IsOptional() readonly staffId?: string;
}

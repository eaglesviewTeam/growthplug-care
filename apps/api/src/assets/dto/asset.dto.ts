import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';
import { ASSET_CATEGORIES, ASSET_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const categories = ASSET_CATEGORIES as unknown as string[];
const statuses = ASSET_STATUSES as unknown as string[];

export class CreateAssetDto {
  /** Leave out for an organisation-wide asset; that needs the permission to be held organisation-wide. */
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsIn(categories) category: string;
  @IsString() @MinLength(2) @MaxLength(160) name: string;
  @IsString() @IsOptional() @MaxLength(160) location?: string;
  @IsUUID() @IsOptional() parentAssetId?: string;
  @IsString() @IsOptional() @MaxLength(120) manufacturer?: string;
  @IsString() @IsOptional() @MaxLength(120) modelName?: string;
  @IsString() @IsOptional() @MaxLength(120) serialNumber?: string;
  @IsDateString() @IsOptional() purchaseDate?: string;
  @Type(() => Number) @IsNumber() @Min(0) @IsOptional() purchaseCost?: number;
  @IsString() @IsOptional() @MaxLength(120) supplierId?: string;
  @IsDateString() @IsOptional() warrantyExpiry?: string;
  @IsString() @IsOptional() @MaxLength(40) condition?: string;
  @IsDateString() @IsOptional() nextServiceDue?: string;
  @IsUUID() @IsOptional() ownerId?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

/** The home cannot change once an asset exists: its work orders and history belong to that home. */
export class UpdateAssetDto {
  @IsIn(categories) @IsOptional() category?: string;
  @IsString() @MinLength(2) @MaxLength(160) @IsOptional() name?: string;
  @IsString() @IsOptional() @MaxLength(160) location?: string;
  /** An empty string takes the asset out of its parent. */
  @IsString() @IsOptional() parentAssetId?: string;
  @IsString() @IsOptional() @MaxLength(120) manufacturer?: string;
  @IsString() @IsOptional() @MaxLength(120) modelName?: string;
  @IsString() @IsOptional() @MaxLength(120) serialNumber?: string;
  @IsDateString() @IsOptional() purchaseDate?: string;
  @Type(() => Number) @IsNumber() @Min(0) @IsOptional() purchaseCost?: number;
  @IsString() @IsOptional() @MaxLength(120) supplierId?: string;
  @IsDateString() @IsOptional() warrantyExpiry?: string;
  @IsString() @IsOptional() @MaxLength(40) condition?: string;
  @IsDateString() @IsOptional() nextServiceDue?: string;
  @IsString() @IsOptional() ownerId?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class ChangeAssetStatusDto {
  @IsIn(statuses) status: string;
  @IsString() @IsOptional() @MaxLength(1000) reason?: string;
}

export class ListAssetsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(categories) @IsOptional() readonly category?: string;
  @IsString() @IsOptional() readonly location?: string;
  @IsUUID() @IsOptional() readonly ownerId?: string;
  @IsUUID() @IsOptional() readonly parentAssetId?: string;
  /** "true" to include assets that were retired or disposed of. */
  @IsString() @IsOptional() readonly includeEnded?: string;
  @IsString() @IsOptional() readonly serviceDue?: string;
  @IsString() @IsOptional() readonly warrantyExpiring?: string;
}

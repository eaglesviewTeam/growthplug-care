import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { BUDGET_CATEGORIES, SUPPLIER_CATEGORIES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';
import { MAXIMUM_LINES } from '../constants/procurement.constants';

const budgetCategories = BUDGET_CATEGORIES as unknown as string[];
const supplierCategories = SUPPLIER_CATEGORIES as unknown as string[];

export class ListSuppliersDto extends PaginationOptionsDto {
  @IsIn(supplierCategories) @IsOptional() readonly category?: string;
}

export class SaveSupplierDto {
  @IsString() @MinLength(2) @MaxLength(160) name: string;
  @IsIn(supplierCategories) @IsOptional() category?: string;
  @IsString() @IsOptional() @MaxLength(160) contactName?: string;
  @IsEmail() @IsOptional() @MaxLength(200) email?: string;
  @IsString() @IsOptional() @MaxLength(40) phone?: string;
  @IsString() @IsOptional() @MaxLength(500) address?: string;
  @IsInt() @Min(1) @Max(5) @IsOptional() rating?: number;
  @IsString() @IsOptional() @MaxLength(160) paymentTerms?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class UpdateSupplierDto {
  @IsString() @MinLength(2) @MaxLength(160) @IsOptional() name?: string;
  @IsIn(supplierCategories) @IsOptional() category?: string;
  @IsString() @IsOptional() @MaxLength(160) contactName?: string;
  @IsEmail() @IsOptional() @MaxLength(200) email?: string;
  @IsString() @IsOptional() @MaxLength(40) phone?: string;
  @IsString() @IsOptional() @MaxLength(500) address?: string;
  @IsInt() @Min(1) @Max(5) @IsOptional() rating?: number;
  @IsString() @IsOptional() @MaxLength(160) paymentTerms?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class SuspendSupplierDto {
  @IsString() @MinLength(5) @MaxLength(1000) reason: string;
}

export class RequestLineDto {
  @IsString() @MinLength(2) @MaxLength(300) description: string;
  @IsNumber({ maxDecimalPlaces: 3 }) @Min(0.001) @Max(1_000_000) quantity: number;
  @IsString() @IsOptional() @MaxLength(40) unit?: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(10_000_000) unitPrice: number;
}

export class SaveRequestDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(3000) justification?: string;
  @IsIn(budgetCategories) @IsOptional() budgetCategory?: string;
  @IsDateString() @IsOptional() neededBy?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAXIMUM_LINES) @ValidateNested({ each: true }) @Type(() => RequestLineDto) lines: RequestLineDto[];
  /** Send for approval straight away instead of saving a draft. */
  @IsBoolean() @IsOptional() submit?: boolean;
}

export class UpdateRequestDto {
  @IsString() @MinLength(3) @MaxLength(160) @IsOptional() title?: string;
  @IsString() @IsOptional() @MaxLength(3000) justification?: string;
  @IsIn(budgetCategories) @IsOptional() budgetCategory?: string;
  @IsDateString() @IsOptional() neededBy?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAXIMUM_LINES) @ValidateNested({ each: true }) @Type(() => RequestLineDto) @IsOptional() lines?: RequestLineDto[];
}

export class ListRequestsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(budgetCategories) @IsOptional() readonly budgetCategory?: string;
  /** Only requests the signed-in person raised. */
  @IsString() @IsOptional() readonly mine?: string;
  /** Only requests waiting for the signed-in person to approve. */
  @IsString() @IsOptional() readonly approvals?: string;
}

export class DecideRequestDto {
  @IsString() @IsOptional() @MaxLength(2000) comments?: string;
}

export class RejectRequestDto {
  @IsString() @MinLength(5) @MaxLength(2000) comments: string;
}

export class CancelDto {
  @IsString() @MinLength(5) @MaxLength(1000) reason: string;
}

export class OrderLineDto {
  @IsString() @MinLength(2) @MaxLength(300) description: string;
  @IsNumber({ maxDecimalPlaces: 3 }) @Min(0.001) @Max(1_000_000) quantity: number;
  @IsString() @IsOptional() @MaxLength(40) unit?: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(10_000_000) unitPrice: number;
}

/** A purchase that skips the request step: the buyer holds both create and approve rights. */
export class DirectOrderDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(3000) justification?: string;
  @IsIn(budgetCategories) budgetCategory: string;
}

export class CreateOrderDto {
  /** The approved request being ordered. Leave out for a direct order. */
  @IsUUID() @IsOptional() requestId?: string;
  @ValidateNested() @Type(() => DirectOrderDto) @IsOptional() direct?: DirectOrderDto;
  @IsUUID() supplierId: string;
  @IsDateString() @IsOptional() expectedAt?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
  /** Lines default to the request's lines; a direct order must give them. */
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAXIMUM_LINES) @ValidateNested({ each: true }) @Type(() => OrderLineDto) @IsOptional() lines?: OrderLineDto[];
}

export class UpdateOrderDto {
  @IsUUID() @IsOptional() supplierId?: string;
  @IsDateString() @IsOptional() expectedAt?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAXIMUM_LINES) @ValidateNested({ each: true }) @Type(() => OrderLineDto) @IsOptional() lines?: OrderLineDto[];
}

export class SendOrderDto {
  @IsDateString() @IsOptional() expectedAt?: string;
}

export class ReceiptLineDto {
  @IsUUID() lineId: string;
  @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) @Max(1_000_000) quantity: number;
  @IsString() @IsOptional() @MaxLength(500) issue?: string;
}

export class ReceiveGoodsDto {
  @IsDateString() @IsOptional() receivedAt?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAXIMUM_LINES) @ValidateNested({ each: true }) @Type(() => ReceiptLineDto) lines: ReceiptLineDto[];
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
  /** The supplier will not send the rest: finish the order as it stands and flag the shortfall. */
  @IsBoolean() @IsOptional() closeShort?: boolean;
}

export class ListOrdersDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly supplierId?: string;
  @IsUUID() @IsOptional() readonly requestId?: string;
  /** One of ON_TRACK, DUE_SOON, OVERDUE. */
  @IsIn(['ON_TRACK', 'DUE_SOON', 'OVERDUE']) @IsOptional() readonly delivery?: string;
}

export class SpendQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsIn(budgetCategories) @IsOptional() readonly category?: string;
  @IsDateString() @IsOptional() readonly from?: string;
  @IsDateString() @IsOptional() readonly to?: string;
}

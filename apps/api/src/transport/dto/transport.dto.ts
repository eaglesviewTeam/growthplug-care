import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { TRANSPORT_BOOKING_STATUSES, VEHICLE_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

const vehicleStatuses = VEHICLE_STATUSES as unknown as string[];
const bookingStatuses = TRANSPORT_BOOKING_STATUSES as unknown as string[];

export class CreateVehicleDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(2) @MaxLength(12) registration: string;
  @IsString() @IsOptional() @MaxLength(60) make?: string;
  @IsString() @IsOptional() @MaxLength(60) modelName?: string;
  @IsString() @IsOptional() @MaxLength(60) vehicleType?: string;
  @IsInt() @Min(1) @Max(60) seats: number;
  @IsInt() @Min(0) @Max(10) @IsOptional() wheelchairSpaces?: number;
  @IsDateString() @IsOptional() motDue?: string;
  @IsDateString() @IsOptional() taxDue?: string;
  @IsDateString() @IsOptional() insuranceExpiry?: string;
  @IsDateString() @IsOptional() serviceDue?: string;
  @IsInt() @Min(0) @IsOptional() mileage?: number;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class UpdateVehicleDto {
  @IsString() @MinLength(2) @MaxLength(12) @IsOptional() registration?: string;
  @IsString() @IsOptional() @MaxLength(60) make?: string;
  @IsString() @IsOptional() @MaxLength(60) modelName?: string;
  @IsString() @IsOptional() @MaxLength(60) vehicleType?: string;
  @IsInt() @Min(1) @Max(60) @IsOptional() seats?: number;
  @IsInt() @Min(0) @Max(10) @IsOptional() wheelchairSpaces?: number;
  @IsIn(vehicleStatuses) @IsOptional() status?: string;
  @IsDateString() @IsOptional() motDue?: string;
  @IsDateString() @IsOptional() taxDue?: string;
  @IsDateString() @IsOptional() insuranceExpiry?: string;
  @IsDateString() @IsOptional() serviceDue?: string;
  @IsInt() @Min(0) @IsOptional() mileage?: number;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class ListVehiclesDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  /** EXPIRED, DUE_SOON, NOT_RECORDED or COMPLIANT, from MOT, tax and insurance. */
  @IsString() @IsOptional() readonly roadworthiness?: string;
  @IsString() @IsOptional() readonly inspectionOverdue?: string;
}

export class InspectionItemDto {
  @IsString() @MinLength(2) @MaxLength(160) item: string;
  @IsBoolean() ok: boolean;
  @IsString() @IsOptional() @MaxLength(500) note?: string;
}

export class RecordInspectionDto {
  @IsDateString() @IsOptional() inspectedAt?: string;
  @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => InspectionItemDto) results: InspectionItemDto[];
  @IsString() @IsOptional() @MaxLength(4000) defects?: string;
  @IsInt() @Min(0) @IsOptional() mileage?: number;
  /** Only takes the vehicle off the road when this is true and the inspection failed. */
  @IsBoolean() @IsOptional() takeOffRoad?: boolean;
  @IsBoolean() @IsOptional() raiseAction?: boolean;
}

export class CreateBookingDto {
  @IsUUID() careHomeId: string;
  @IsString() @MinLength(3) @MaxLength(200) purpose: string;
  @IsString() @MinLength(2) @MaxLength(200) destination: string;
  @IsDateString() departAt: string;
  @IsDateString() @IsOptional() returnAt?: string;
  @IsInt() @Min(1) @Max(60) passengerCount: number;
  @IsInt() @Min(0) @Max(10) @IsOptional() wheelchairCount?: number;
  @IsArray() @ArrayMaxSize(60) @IsUUID(undefined, { each: true }) @IsOptional() residentIds?: string[];
  @IsUUID() @IsOptional() vehicleId?: string;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class UpdateBookingDto {
  @IsString() @MinLength(3) @MaxLength(200) @IsOptional() purpose?: string;
  @IsString() @MinLength(2) @MaxLength(200) @IsOptional() destination?: string;
  @IsDateString() @IsOptional() departAt?: string;
  @IsDateString() @IsOptional() returnAt?: string;
  @IsInt() @Min(1) @Max(60) @IsOptional() passengerCount?: number;
  @IsInt() @Min(0) @Max(10) @IsOptional() wheelchairCount?: number;
  @IsArray() @ArrayMaxSize(60) @IsUUID(undefined, { each: true }) @IsOptional() residentIds?: string[];
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class ConfirmBookingDto {
  @IsUUID() vehicleId: string;
  @IsUUID() driverId: string;
}

export class StartBookingDto {
  @IsInt() @Min(0) @IsOptional() mileageStart?: number;
}

export class CompleteBookingDto {
  @IsInt() @Min(0) @IsOptional() mileageEnd?: number;
  @IsString() @IsOptional() @MaxLength(2000) notes?: string;
}

export class CancelBookingDto {
  @IsString() @MinLength(3) @MaxLength(1000) reason: string;
}

export class ListBookingsDto extends PaginationOptionsDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly vehicleId?: string;
  @IsString() @IsOptional() readonly mine?: string;
  /** Only bookings that are still to happen or on the road. */
  @IsString() @IsOptional() readonly open?: string;
}

export class DriversQueryDto {
  @IsUUID() @IsOptional() readonly careHomeId?: string;
}

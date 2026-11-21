import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { PaginationOrder } from '../enums/pagination-order.enum';
import { DEFAULT_PAGE_SIZE, DEFAULT_START_PAGE } from '../constants/pagination.constants';
import type { PaginationMetaDtoParameters } from '../interfaces/pagination-meta.interface';

export { PaginationOrder };
export type { PaginationMetaDtoParameters };

export class PaginationOptionsDto {
  @IsEnum(PaginationOrder)
  @IsOptional()
  readonly order?: PaginationOrder = PaginationOrder.DESC;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  readonly page?: number = DEFAULT_START_PAGE;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  readonly limit?: number = DEFAULT_PAGE_SIZE;

  @IsString()
  @IsOptional()
  readonly search?: string;

  /** One value of the listed model's status enum; each service validates it. */
  @IsString()
  @IsOptional()
  readonly status?: string;

  @IsString()
  @IsOptional()
  readonly startDate?: string;

  @IsString()
  @IsOptional()
  readonly endDate?: string;

  get skip(): number {
    return ((this.page || DEFAULT_START_PAGE) - 1) * (this.limit || DEFAULT_PAGE_SIZE);
  }
}

export class PaginationMetaDto {
  readonly page: number;
  readonly limit: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasPreviousPage: boolean;
  readonly hasNextPage: boolean;

  constructor({ paginationOptionsDto, itemCount }: PaginationMetaDtoParameters) {
    this.page = paginationOptionsDto.page ?? DEFAULT_START_PAGE;
    this.limit = paginationOptionsDto.limit ?? DEFAULT_PAGE_SIZE;
    this.totalItems = itemCount;
    this.totalPages = this.limit > 0 ? Math.ceil(this.totalItems / this.limit) : 0;
    this.hasPreviousPage = this.page > 1;
    this.hasNextPage = this.page < this.totalPages;
  }
}

export class Pagination<T> {
  @IsArray()
  readonly data: T[];

  readonly meta: PaginationMetaDto;

  constructor(data: T[], meta: PaginationMetaDto) {
    this.data = data;
    this.meta = meta;
  }

  static of<T>(items: T[], totalItems: number, query: PaginationOptionsDto): Pagination<T> {
    return new Pagination(items, new PaginationMetaDto({ paginationOptionsDto: query, itemCount: totalItems }));
  }
}

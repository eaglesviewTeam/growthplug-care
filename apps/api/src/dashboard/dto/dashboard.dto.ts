import { IsOptional, IsUUID } from 'class-validator';

export class DashboardQueryDto {
  @IsUUID() @IsOptional() regionId?: string;
  @IsUUID() @IsOptional() careHomeId?: string;
}

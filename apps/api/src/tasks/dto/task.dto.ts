import { IsBooleanString, IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { TASK_STATUSES } from '@growthplug-care/shared-types';
import { PaginationOptionsDto } from '../../common/dto/pagination.dto';

export class CreateTaskDto {
  @IsString() @MinLength(2) @MaxLength(160) title: string;
  @IsString() @IsOptional() @MaxLength(1000) description?: string;
  @IsUUID() @IsOptional() careHomeId?: string;
  @IsUUID() @IsOptional() assigneeId?: string;
  @IsDateString() @IsOptional() dueDate?: string;
}

export class UpdateTaskStatusDto {
  @IsIn(TASK_STATUSES as unknown as string[]) status: (typeof TASK_STATUSES)[number];
}

export class AssignTaskDto {
  @IsUUID() assigneeId: string;
}

export class ListTasksDto extends PaginationOptionsDto {
  /** `true` limits the list to the caller's own tasks. */
  @IsBooleanString() @IsOptional() readonly mine?: string;
  @IsBooleanString() @IsOptional() readonly overdue?: string;
  @IsUUID() @IsOptional() readonly careHomeId?: string;
  @IsUUID() @IsOptional() readonly assigneeId?: string;
}

export class AddCommentDto {
  @IsString() @MinLength(1) @MaxLength(2000) body: string;
}

import type { TaskType } from '@growthplug-care/shared-types';

export interface SystemTaskInput {
  type: TaskType;
  title: string;
  description?: string;
  careHomeId?: string | null;
  assigneeId?: string | null;
  dueDate?: Date | null;
  sourceType?: string;
  sourceId?: string;
}

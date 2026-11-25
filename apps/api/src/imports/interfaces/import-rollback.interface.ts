import type { Prisma } from '@growthplug-care/db';
import type { PrismaService } from '@growthplug-care/db';

export interface RollbackContext {
  prisma: PrismaService;
  organisationId: string;
  batchId: string;
  importedAt: Date;
}

export interface RollbackActor {
  id: string;
  name: string;
}

/** What a rollback finds out about the records an import created. */
export interface RollbackAssessment {
  /** Record id → the words used for it in messages. */
  labels: Map<string, string>;
  /** Record id → reasons it cannot be removed. */
  blockers: Map<string, string[]>;
  /** Things the rollback leaves in place. */
  notes: string[];
}

/** How to check and remove what one kind of import created. */
export interface RollbackPlan {
  assess(context: RollbackContext, ids: string[]): Promise<RollbackAssessment>;
  remove(tx: Prisma.TransactionClient, context: RollbackContext, ids: string[], actor: RollbackActor): Promise<void>;
}

import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ImportEntity, ImportRollbackCheck, ImportStatus, RequestUser } from '@growthplug-care/shared-types';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { IMPORT_AUDIT_ENTITY, IMPORT_TRANSACTION_TIMEOUT_MS, ROLLBACK_NOTE_PREFIX } from './constants/import.constants';
import { rollbackBatchBlock, rollbackWindowEnd, toBlockers } from './helpers/import-rollback.helper';
import { ROLLBACK_PLANS } from './rollback/rollback-plans';

export interface RollbackBatch {
  id: string;
  organisationId: string;
  entity: ImportEntity;
  status: ImportStatus;
  importedAt: Date | null;
  uploadedById: string;
  signOffNotes: string | null;
}

/**
 * Undoes an import within a week, but only if nothing it created has been changed or built on since.
 * It removes records the same way the rest of the system does (marked deleted, kept for the audit trail),
 * and refuses with a line for each record that is in the way.
 */
@Injectable()
export class ImportRollbackService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
  ) {}

  async check(user: RequestUser, batch: RollbackBatch): Promise<ImportRollbackCheck> {
    const windowEndsAt = batch.importedAt ? rollbackWindowEnd(batch.importedAt).toISOString() : null;
    const cannotBecause = rollbackBatchBlock({ status: batch.status, importedAt: batch.importedAt, uploadedById: batch.uploadedById, importedById: await this.importedBy(batch) }, user.id, new Date());
    const ids = await this.createdIds(batch);
    if (cannotBecause && (batch.status !== 'IMPORTED' || !batch.importedAt)) return { allowed: false, recordCount: ids.length, windowEndsAt, cannotBecause, blockers: [], notes: [] };
    const assessment = await ROLLBACK_PLANS[batch.entity].assess(this.context(batch), ids);
    const blockers = toBlockers(assessment.labels, assessment.blockers);
    return { allowed: !cannotBecause && !blockers.length && ids.length > 0, recordCount: ids.length, windowEndsAt, cannotBecause: cannotBecause ?? (ids.length ? null : 'This import created no records.'), blockers, notes: assessment.notes };
  }

  async rollback(user: RequestUser, batch: RollbackBatch, reason: string): Promise<void> {
    const result = await this.check(user, batch);
    if (result.cannotBecause) throw new ConflictException(result.cannotBecause);
    if (result.blockers.length) {
      const summary = result.blockers.slice(0, 5).map((blocker) => `${blocker.record}: ${blocker.reason}`).join(' ');
      throw new ConflictException({ statusCode: 409, message: `This import cannot be rolled back because things have changed since it ran. ${summary}${result.blockers.length > 5 ? ` (and ${result.blockers.length - 5} more)` : ''}`, blockers: result.blockers });
    }
    const ids = await this.createdIds(batch);
    const context = this.context(batch);
    const actor = { id: user.id, name: user.name };
    const previousSignOff = batch.signOffNotes ? ` (it had been signed off: ${batch.signOffNotes})` : '';
    await this.prisma.$transaction(
      async (tx) => {
        await ROLLBACK_PLANS[batch.entity].remove(tx, context, ids, actor);
        await tx.importRow.updateMany({ where: { batchId: batch.id, status: 'IMPORTED' }, data: { status: 'SKIPPED', createdEntityId: null } });
        await tx.importBatch.update({ where: { id: batch.id }, data: { status: 'REJECTED', importedRows: 0, signOffNotes: `${ROLLBACK_NOTE_PREFIX} ${reason.trim()}${previousSignOff}` } });
      },
      { timeout: IMPORT_TRANSACTION_TIMEOUT_MS, maxWait: 30_000 },
    );
    await this.prisma.auditLog.createMany({
      data: ids.map((id) => ({ organisationId: batch.organisationId, actorId: user.id, actorName: user.name, action: `${batch.entity.toLowerCase()}.import_rolled_back`, entityType: batch.entity, entityId: id, metadata: { batchId: batch.id } })),
    });
    await this.activity.add(user, batch.organisationId, IMPORT_AUDIT_ENTITY, batch.id, `Rolled back by ${user.name}: ${reason.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'import.rolled_back', entityType: IMPORT_AUDIT_ENTITY, entityId: batch.id, metadata: { records: ids.length } });
  }

  /** The ids of everything the batch created. Several rows can share one (audit template questions), so they are de-duplicated. */
  private async createdIds(batch: RollbackBatch): Promise<string[]> {
    const rows = await this.prisma.importRow.findMany({ where: { batchId: batch.id, status: 'IMPORTED', createdEntityId: { not: null } }, select: { createdEntityId: true } });
    return [...new Set(rows.map((row) => row.createdEntityId as string))];
  }

  /** Who pressed Import, from the audit trail. */
  private async importedBy(batch: RollbackBatch): Promise<string | null> {
    const entry = await this.prisma.auditLog.findFirst({ where: { entityType: IMPORT_AUDIT_ENTITY, entityId: batch.id, action: 'import.completed' }, orderBy: { createdAt: 'desc' }, select: { actorId: true } });
    return entry?.actorId ?? null;
  }

  private context(batch: RollbackBatch) {
    return { prisma: this.prisma, organisationId: batch.organisationId, batchId: batch.id, importedAt: batch.importedAt as Date };
  }
}

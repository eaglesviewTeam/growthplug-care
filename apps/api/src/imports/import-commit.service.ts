import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ImportEntity } from '@growthplug-care/shared-types';
import { IMPORT_TRANSACTION_TIMEOUT_MS } from './constants/import.constants';
import { IMPORT_DEFINITIONS } from './definitions';
import { applyMapping, unpackMapping } from './helpers/import-mapping.helper';
import { ReferenceService } from '../reference/reference.service';
import { ImportLookupsService } from './import-lookups.service';

export interface CommitSummary {
  importedRows: number;
  skippedRows: number;
  createdIds: Array<{ rowId: string; id: string }>;
}

/**
 * Writes a batch's valid rows. The whole batch goes in one transaction, so a failure leaves nothing behind.
 * It never sends email, raises tasks or creates notifications: it only writes the records themselves.
 */
@Injectable()
export class ImportCommitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lookups: ImportLookupsService,
    private readonly references: ReferenceService,
  ) {}

  async run(batch: { id: string; organisationId: string; entity: ImportEntity; mapping: unknown }, importerId: string): Promise<CommitSummary> {
    const definition = IMPORT_DEFINITIONS[batch.entity];
    const mapping = unpackMapping(batch.mapping).fields;
    const lookups = await this.lookups.load(batch.organisationId, importerId, batch.entity);
    const pending = await this.prisma.importRow.findMany({ where: { batchId: batch.id, status: 'VALID', createdEntityId: null }, orderBy: { rowNumber: 'asc' } });
    const rows = pending.map((row) => ({ rowId: row.id, values: applyMapping(definition.columns, mapping, row.raw as Record<string, string>) }));

    return this.prisma.$transaction(
      async (tx) => {
        const created = await definition.commit({ tx, lookups, nextReference: (prefix) => this.references.next(batch.organisationId, prefix) }, rows);
        for (const [rowId, id] of created) await tx.importRow.update({ where: { id: rowId }, data: { status: 'IMPORTED', createdEntityId: id } });
        const skipped = await tx.importRow.updateMany({ where: { batchId: batch.id, status: 'INVALID' }, data: { status: 'SKIPPED' } });
        const importedRows = await tx.importRow.count({ where: { batchId: batch.id, status: 'IMPORTED' } });
        await tx.importBatch.update({ where: { id: batch.id }, data: { status: 'IMPORTED', importedRows, importedAt: new Date() } });
        return { importedRows, skippedRows: skipped.count, createdIds: [...created].map(([rowId, id]) => ({ rowId, id })) };
      },
      { timeout: IMPORT_TRANSACTION_TIMEOUT_MS, maxWait: 30_000 },
    );
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ImportEntity } from '@growthplug-care/shared-types';
import { MAX_ERRORS_PER_ROW } from './constants/import.constants';
import { IMPORT_DEFINITIONS } from './definitions';
import { applyMapping, unpackMapping } from './helpers/import-mapping.helper';
import type { ImportLookups, ImportValues } from './interfaces/import-definition.interface';
import { ImportLookupsService } from './import-lookups.service';

export interface RowCheck {
  id: string;
  errors: string[];
}

/** Checks every stored row of a batch against the entity's rules and what already exists. */
@Injectable()
export class ImportValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lookups: ImportLookupsService,
  ) {}

  async check(batch: { id: string; organisationId: string; entity: ImportEntity; mapping: unknown }, importerId: string): Promise<{ checks: RowCheck[]; lookups: ImportLookups; valuesList: ImportValues[]; rowNumbers: number[] }> {
    const definition = IMPORT_DEFINITIONS[batch.entity];
    const mapping = unpackMapping(batch.mapping).fields;
    const lookups = await this.lookups.load(batch.organisationId, importerId, batch.entity);
    const rows = await this.prisma.importRow.findMany({ where: { batchId: batch.id }, orderBy: { rowNumber: 'asc' } });
    const valuesList: ImportValues[] = rows.map((row) => applyMapping(definition.columns, mapping, row.raw as Record<string, string>));
    const acrossRows = definition.validateAcrossRows?.(valuesList);
    const firstRowByKey = new Map<string, number>();
    const checks = rows.map((row, index) => {
      const values = valuesList[index];
      const errors = definition.validate(values, lookups);
      const key = definition.duplicateKey(values);
      if (key) {
        if (lookups.existingKeys[batch.entity].has(key)) errors.push('This record already exists, so it would be a duplicate.');
        const first = firstRowByKey.get(key);
        if (first !== undefined) errors.push(`This row repeats row ${first} in the file.`);
        else firstRowByKey.set(key, row.rowNumber);
      }
      errors.push(...(acrossRows?.[index] ?? []));
      return { id: row.id, errors: errors.slice(0, MAX_ERRORS_PER_ROW) };
    });
    return { checks, lookups, valuesList, rowNumbers: rows.map((row) => row.rowNumber) };
  }
}

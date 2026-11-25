import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { ImportEntity, ImportPreview, ImportPreviewRow } from '@growthplug-care/shared-types';
import { PREVIEW_ROW_LIMIT } from './constants/import.constants';
import { IMPORT_DEFINITIONS } from './definitions';
import { countTemplateQuestions, describeRow, newReferenceData } from './helpers/import-preview.helper';
import { missingRequiredColumns, unpackMapping } from './helpers/import-mapping.helper';
import { ImportValidationService } from './import-validation.service';

/** A dry run: the same checks as the real import, reported as "what would happen", with nothing written. */
@Injectable()
export class ImportPreviewService {
  constructor(private readonly validation: ImportValidationService) {}

  async preview(batch: { id: string; organisationId: string; entity: ImportEntity; status: string; mapping: unknown }, importerId: string): Promise<ImportPreview> {
    if (batch.status === 'IMPORTED') throw new ConflictException('This file has already been imported.');
    if (batch.status === 'REJECTED') throw new ConflictException('This import was rejected, so there is nothing to preview.');
    const definition = IMPORT_DEFINITIONS[batch.entity];
    const missing = missingRequiredColumns(definition.columns, unpackMapping(batch.mapping).fields);
    if (missing.length) throw new BadRequestException(`Match these columns before previewing: ${missing.map((column) => column.label).join(', ')}.`);

    const { checks, lookups, valuesList, rowNumbers } = await this.validation.check(batch, importerId);
    const validValues = valuesList.filter((_, index) => !checks[index].errors.length);
    const templateQuestionCounts = countTemplateQuestions(validValues);
    const rows: ImportPreviewRow[] = [];
    let willCreate = 0;
    let willSkip = 0;
    checks.forEach((check, index) => {
      const invalid = check.errors.length > 0;
      if (invalid) willSkip++;
      else willCreate++;
      if (rows.length >= PREVIEW_ROW_LIMIT) return;
      if (invalid) rows.push({ rowNumber: rowNumbers[index], action: 'SKIP', summary: 'Skipped: this row has problems.', notes: [], errors: check.errors });
      else {
        const description = describeRow(batch.entity, valuesList[index], lookups, templateQuestionCounts);
        rows.push({ rowNumber: rowNumbers[index], action: 'CREATE', summary: description.summary, notes: description.notes, errors: [] });
      }
    });
    return { batchId: batch.id, entity: batch.entity, totalRows: checks.length, willCreate, willSkip, newReferenceData: newReferenceData(batch.entity, validValues, lookups), rows, truncated: checks.length > rows.length };
  }
}

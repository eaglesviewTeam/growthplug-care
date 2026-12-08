import type { CareFormApplicability, CareFormStage, CareFormStatus, CareFormSummary } from '@growthplug-care/shared-types';
import type { CareFormRow } from '../interfaces/care-form-row.interface';

export function toFormSummary(row: CareFormRow, homeNames: Map<string, string>): CareFormSummary {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    description: row.description,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    stage: row.stage as CareFormStage,
    applicability: row.applicability as CareFormApplicability,
    status: row.status as CareFormStatus,
    version: row.version,
    careHomeId: row.careHomeId,
    careHomeName: row.careHomeId ? homeNames.get(row.careHomeId) ?? null : null,
    questionCount: row.questionCount,
    hasUnpublishedChanges: row.version > 0 && JSON.stringify(row.draftDefinition) !== JSON.stringify(row.publishedDefinition),
    updatedAt: row.updatedAt.toISOString(),
  };
}

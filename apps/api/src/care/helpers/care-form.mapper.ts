import type { CareFormApplicability, CareFormApproverType, CareFormStage, CareFormStatus, CareFormSummary } from '@growthplug-care/shared-types';
import type { CareFormRow } from '../interfaces/care-form-row.interface';

export function toFormSummary(row: CareFormRow, homeNames: Map<string, string>, userNames: Map<string, string> = new Map()): CareFormSummary {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    description: row.description,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    stage: row.stage as CareFormStage,
    stages: (row.stages?.length ? row.stages : [row.stage]) as CareFormStage[],
    approvalRequired: row.approvalRequired,
    approverType: row.approverType as CareFormApproverType,
    approverId: row.approverId,
    approverName: row.approverId ? userNames.get(row.approverId) ?? null : null,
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

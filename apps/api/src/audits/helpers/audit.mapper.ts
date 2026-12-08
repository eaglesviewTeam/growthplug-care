import type { AuditChoiceOption, AuditSectionView, AuditSummary, AuditTemplateSummary } from '@growthplug-care/shared-types';

export const TEMPLATE_TREE = {
  sections: { orderBy: { sortOrder: 'asc' as const }, include: { questions: { orderBy: { sortOrder: 'asc' as const } } } },
};

export function toSections(sections: any[]): AuditSectionView[] {
  return sections.map((section) => ({
    id: section.id,
    title: section.title,
    questions: section.questions.map((question: any) => ({
      id: question.id,
      sectionId: question.sectionId,
      text: question.text,
      guidance: question.guidance,
      answerType: question.answerType,
      required: question.required,
      weight: question.weight,
      isCritical: question.isCritical,
      evidenceRequired: question.evidenceRequired,
      commentRequiredOnFail: question.commentRequiredOnFail,
      triggersFinding: question.triggersFinding,
      options: (question.options as AuditChoiceOption[] | null) ?? null,
      visibleWhen: question.visibleWhenQuestionId && question.visibleWhenValue ? { questionId: question.visibleWhenQuestionId, value: question.visibleWhenValue } : null,
    })),
  }));
}

export function toTemplateSummary(row: any): AuditTemplateSummary {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    category: row.category,
    version: row.version,
    status: row.status,
    passMark: row.passMark,
    auditType: row.auditType ?? 'ANY',
    questionCount: row._count?.questions ?? 0,
    auditCount: row._count?.audits ?? 0,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

const OPEN = ['SCHEDULED', 'IN_PROGRESS', 'RETURNED'];

export function toAuditSummary(row: any, today: Date): AuditSummary {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    templateId: row.templateId,
    templateName: row.template.name,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    auditorId: row.auditorId,
    auditorName: row.auditor.displayName,
    scheduledDate: row.scheduledDate.toISOString(),
    dueDate: row.dueDate.toISOString(),
    priority: row.priority,
    frequency: row.frequency,
    status: row.status,
    score: row.score,
    result: row.result,
    criticalFailures: row.criticalFailures,
    isOverdue: OPEN.includes(row.status) && row.dueDate < today,
    findingCount: row._count?.findings ?? 0,
    auditType: row.auditType ?? 'INTERNAL',
    externalBody: row.externalBody ?? null,
  };
}

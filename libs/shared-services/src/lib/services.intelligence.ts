import type {
  AcceptClassificationInput,
  AiDraftInput,
  AiDraftResult,
  CreatePlanActionsInput,
  DraftManagementReportInput,
  EvidenceClassificationView,
  GeneratePlanInput,
  ImprovementPlanDetail,
  ImprovementPlanSummary,
  IntelligenceCapabilities,
  IntelligenceStats,
  ListQuery,
  ManagementReportCatalogueItem,
  ManagementReportDraft,
  Paginated,
  RegulatoryImportResult,
  RegulatoryUpdateDetail,
  RegulatoryUpdateSummary,
  RenderedReportPdf,
  RenderReportPdfInput,
  SaveRegulatoryUpdateInput,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { INTELLIGENCE_ENDPOINTS as E } from './api-endpoints.intelligence';

/** Typed calls for evidence suggestions, regulatory updates, improvement plans and management reports. */
export function createIntelligenceServices(api: ApiClient) {
  return {
    stats: () => api.get<IntelligenceStats>(E.stats),
    capabilities: () => api.get<IntelligenceCapabilities>(E.capabilities),
    draft: (input: AiDraftInput) => api.post<AiDraftResult>(E.draft, input),
    evidence: {
      list: (query?: ListQuery) => api.get<Paginated<EvidenceClassificationView>>(E.evidence.list, query),
      classify: (evidenceId: string) => api.post<EvidenceClassificationView>(E.evidence.classify(evidenceId)),
      accept: (id: string, input: AcceptClassificationInput) => api.post<EvidenceClassificationView>(E.evidence.accept(id), input),
      reject: (id: string) => api.post<EvidenceClassificationView>(E.evidence.reject(id)),
    },
    regulatory: {
      list: (query?: ListQuery) => api.get<Paginated<RegulatoryUpdateSummary>>(E.regulatory.list, query),
      get: (id: string) => api.get<RegulatoryUpdateDetail>(E.regulatory.one(id)),
      create: (input: SaveRegulatoryUpdateInput) => api.post<RegulatoryUpdateDetail>(E.regulatory.list, input),
      update: (id: string, input: Partial<SaveRegulatoryUpdateInput>) => api.patch<RegulatoryUpdateDetail>(E.regulatory.one(id), input),
      import: (format: 'json' | 'csv', content: string) => api.post<RegulatoryImportResult>(E.regulatory.import, { format, content }),
      analyse: (id: string) => api.post<RegulatoryUpdateDetail>(E.regulatory.analyse(id)),
      setStatus: (id: string, status: string, comments?: string) => api.post<RegulatoryUpdateDetail>(E.regulatory.status(id), { status, comments }),
      createTasks: (id: string) => api.post<{ created: number }>(E.regulatory.tasks(id)),
      raiseActions: (id: string, requirementIds: string[]) => api.post<{ created: number }>(E.regulatory.actions(id), { requirementIds }),
    },
    plans: {
      list: (query?: ListQuery) => api.get<Paginated<ImprovementPlanSummary>>(E.plans.list, query),
      get: (id: string) => api.get<ImprovementPlanDetail>(E.plans.one(id)),
      generate: (input: GeneratePlanInput) => api.post<ImprovementPlanDetail>(E.plans.generate, input),
      update: (id: string, input: Record<string, unknown>) => api.patch<ImprovementPlanDetail>(E.plans.one(id), input),
      approve: (id: string) => api.post<ImprovementPlanDetail>(E.plans.approve(id)),
      start: (id: string) => api.post<ImprovementPlanDetail>(E.plans.start(id)),
      complete: (id: string) => api.post<ImprovementPlanDetail>(E.plans.complete(id)),
      cancel: (id: string) => api.post<ImprovementPlanDetail>(E.plans.cancel(id)),
      createActions: (id: string, input: CreatePlanActionsInput) => api.post<ImprovementPlanDetail>(E.plans.createActions(id), input),
    },
    reports: {
      catalogue: () => api.get<ManagementReportCatalogueItem[]>(E.reports.catalogue),
      draft: (input: DraftManagementReportInput) => api.post<ManagementReportDraft>(E.reports.draft, input),
      pdf: (input: RenderReportPdfInput) => api.post<RenderedReportPdf>(E.reports.pdf, input),
    },
  };
}

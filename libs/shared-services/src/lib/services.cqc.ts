import type {
  AssessableItem,
  AssessmentFrameworkView,
  ComplimentDetail,
  ComplimentSummary,
  CqcAssessmentItemView,
  EvidenceRegisterStats,
  FrameworkBulkResult,
  InspectionOutcomeView,
  InspectionReportAnalysis,
  LessonLearnedView,
  LessonThemesResult,
  CqcAssessmentDetail,
  CqcAssessmentSummary,
  CqcMethodologyView,
  CqcOverview,
  CqcPerformanceResult,
  CqcRatingRules,
  CqcDomain,
  EvidenceRegisterRow,
  FrameworkItemVersionView,
  KloeView,
  LinkableRecord,
  ListQuery,
  Paginated,
  QualityStatementView,
  RegulationDetail,
  RegulationView,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { COMPLIMENT_ENDPOINTS as C, CQC_ENDPOINTS as E, EVIDENCE_REGISTER_ENDPOINTS as R, LESSON_ENDPOINTS as L } from './api-endpoints.cqc';

type Payload = Record<string, unknown>;

/** The CQC catalogue and rating. Every change returns the refreshed list so a screen can replace its rows. */
export function createCqcServices(api: ApiClient) {
  return {
    performance: (query?: { careHomeId?: string; regionId?: string }) => api.get<CqcPerformanceResult>(E.performance, query),
    frameworks: () => api.get<AssessmentFrameworkView[]>(E.frameworks),
    createFramework: (data: Payload) => api.post<AssessmentFrameworkView>(E.frameworks, data),
    updateFramework: (id: string, data: Payload) => api.patch<AssessmentFrameworkView[]>(E.framework(id), data),
    deleteFramework: (id: string) => api.delete<AssessmentFrameworkView[]>(E.framework(id)),
    resetFramework: (id: string) => api.post<{ restored: number; added: number; archived: number }>(E.frameworkReset(id)),
    installPlatformFramework: (key: string) => api.post<AssessmentFrameworkView[]>(E.frameworkPlatform(key)),
    bulkUploadFramework: (id: string, data: Payload) => api.post<FrameworkBulkResult>(E.frameworkBulk(id), data),
    reorderQualityStatements: (ids: string[]) => api.post<void>(E.qualityStatementsReorder, { ids }),
    reorderKloes: (ids: string[]) => api.post<void>(E.kloesReorder, { ids }),
    qualityStatements: (query?: { frameworkId?: string; domain?: string }) => api.get<QualityStatementView[]>(E.qualityStatements, query),
    createQualityStatement: (data: Payload) => api.post<QualityStatementView[]>(E.qualityStatements, data),
    updateQualityStatement: (id: string, data: Payload) => api.patch<QualityStatementView[]>(E.qualityStatement(id), data),
    statementVersions: (id: string) => api.get<FrameworkItemVersionView[]>(E.statementVersions(id)),
    kloeVersions: (id: string) => api.get<FrameworkItemVersionView[]>(E.kloeVersions(id)),
    kloes: (query?: { frameworkId?: string; domain?: string }) => api.get<KloeView[]>(E.kloes, query),
    createKloe: (data: Payload) => api.post<KloeView[]>(E.kloes, data),
    updateKloe: (id: string, data: Payload) => api.patch<KloeView[]>(E.kloe(id), data),
    overview: (query?: { careHomeId?: string }) => api.get<CqcOverview>(E.overview, query),
    report: (query?: { careHomeId?: string }) => api.download(E.report + (query?.careHomeId ? `?careHomeId=${query.careHomeId}` : '')),
    frameworkSummary: (frameworkId?: string) => api.get<Array<{ domain: CqcDomain; statements: number; kloes: number }>>(E.frameworkSummary, frameworkId ? { frameworkId } : undefined),
    regulationDetail: (id: string) => api.get<RegulationDetail>(E.regulationDetail(id)),
    assessments: (query?: ListQuery) => api.get<Paginated<CqcAssessmentSummary>>(E.assessments, query),
    assessment: (id: string) => api.get<CqcAssessmentDetail>(E.assessment(id)),
    assessableItems: (frameworkIds: string[]) => api.get<AssessableItem[]>(E.assessableItems, { frameworkIds: frameworkIds.join(',') }),
    startAssessment: (data: Payload) => api.post<CqcAssessmentDetail>(E.assessments, data),
    startScheduledAssessment: (id: string) => api.post<CqcAssessmentDetail>(E.assessmentStart(id)),
    duplicateAssessment: (id: string) => api.post<CqcAssessmentDetail>(E.assessmentDuplicate(id)),
    /** Saves one answer, comment or override and returns just that item, so the page updates at once. */
    respond: (id: string, itemId: string, data: Payload) => api.patch<CqcAssessmentItemView>(E.assessmentItem(id, itemId), data),
    uploadQuestionEvidence: (id: string, itemId: string, index: number, form: FormData) => api.upload<CqcAssessmentItemView>(E.questionEvidence(id, itemId, index), form),
    linkQuestionEvidence: (id: string, itemId: string, index: number, evidenceId: string) => api.post<CqcAssessmentItemView>(E.questionEvidenceLink(id, itemId, index), { evidenceId }),
    addQuestionLink: (id: string, itemId: string, index: number, title: string, url: string) => api.post<CqcAssessmentItemView>(E.questionLinks(id, itemId, index), { title, url }),
    removeQuestionLink: (id: string, itemId: string, index: number, linkIndex: number) => api.delete<CqcAssessmentItemView>(E.questionLink(id, itemId, index, linkIndex)),
    removeQuestionEvidence: (id: string, itemId: string, index: number, evidenceId: string) => api.delete<CqcAssessmentItemView>(E.questionEvidenceOne(id, itemId, index, evidenceId)),
    raiseItemAction: (id: string, itemId: string, data: Payload) => api.post<CqcAssessmentDetail>(E.assessmentItemAction(id, itemId), data),
    reviewAssessment: (id: string, comments?: string) => api.post<CqcAssessmentDetail>(E.assessmentReview(id), { comments }),
    submitAssessment: (id: string) => api.post<CqcAssessmentDetail>(E.assessmentSubmit(id)),
    approveAssessment: (id: string, comments?: string) => api.post<CqcAssessmentDetail>(E.assessmentApprove(id), { comments }),
    returnAssessment: (id: string, comments: string) => api.post<CqcAssessmentDetail>(E.assessmentReturn(id), { comments }),
    methodologies: () => api.get<{ active: { version: number; name: string; rules: CqcRatingRules }; versions: CqcMethodologyView[] }>(E.methodology),
    createMethodology: (data: Payload) => api.post<CqcMethodologyView>(E.methodology, data),
    updateMethodology: (id: string, data: Payload) => api.patch<CqcMethodologyView>(E.methodologyOne(id), data),
    activateMethodology: (id: string) => api.post<CqcMethodologyView>(E.methodologyActivate(id)),
    revertMethodology: (id: string) => api.post<CqcMethodologyView>(E.methodologyRevert(id)),
    revertRegulation: (id: string, version: number) => api.post<RegulationView[]>(E.regulationRevert(id), { version }),
    outcomes: (query?: ListQuery) => api.get<Paginated<InspectionOutcomeView>>(E.outcomes, query),
    recordOutcome: (data: Payload) => api.post<InspectionOutcomeView>(E.outcomes, data),
    outcome: (id: string) => api.get<InspectionOutcomeView>(E.outcome(id)),
    editOutcome: (id: string, data: Payload) => api.patch<InspectionOutcomeView>(E.outcome(id), data),
    readOutcomeReport: (id: string) => api.post<InspectionReportAnalysis>(E.outcomeReadReport(id)),
    archiveOutcome: (id: string) => api.post<InspectionOutcomeView>(E.outcomeArchive(id)),
    restoreOutcome: (id: string) => api.post<InspectionOutcomeView>(E.outcomeRestore(id)),
    evidenceRegister: (query?: ListQuery) => api.get<Paginated<EvidenceRegisterRow>>(R.register, query),
    evidenceStats: (query?: ListQuery) => api.get<EvidenceRegisterStats>(R.stats, query),
    /** The file as shown in the browser, for PDFs, pictures and text. */
    evidencePreview: (id: string) => api.download(R.preview(id)),
    linkableRecords: () => api.get<LinkableRecord[]>(R.records),
    evidenceFromRecord: (data: Payload) => api.post<{ id: string }>(R.fromRecord, data),
    addEvidenceLinks: (id: string, links: Array<{ entityType: string; entityId: string }>) => api.post<void>(R.links(id), { links }),
    removeEvidenceLink: (id: string, linkId: string) => api.delete(R.link(id, linkId)),
    updateEvidenceDetails: (id: string, data: Payload) => api.patch<void>(R.details(id), data),
    regulations: () => api.get<RegulationView[]>(E.regulations),
    createRegulation: (data: Payload) => api.post<RegulationView[]>(E.regulations, data),
    updateRegulation: (id: string, data: Payload) => api.patch<RegulationView[]>(E.regulation(id), data),
  };
}

/** Compliments, shown next to complaints under Feedback. */
export function createComplimentServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<ComplimentSummary>>(C.list, query),
    get: (id: string) => api.get<ComplimentDetail>(C.one(id)),
    create: (data: Payload) => api.post<ComplimentDetail>(C.list, data),
    update: (id: string, data: Payload) => api.patch<ComplimentDetail>(C.one(id), data),
    remove: (id: string) => api.delete(C.one(id)),
  };
}

/** Lessons learned, usually written from an action. */
export function createLessonServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<LessonLearnedView>>(L.list, query),
    get: (id: string) => api.get<LessonLearnedView>(L.one(id)),
    create: (data: Payload) => api.post<LessonLearnedView>(L.list, data),
    update: (id: string, data: Payload) => api.patch<LessonLearnedView>(L.one(id), data),
    share: (id: string) => api.post<LessonLearnedView>(L.share(id)),
    themes: () => api.post<LessonThemesResult>(L.themes),
    remove: (id: string) => api.delete(L.one(id)),
  };
}

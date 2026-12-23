import type {
  AcknowledgementReport,
  PolicyQuizReview,
  ActivityView,
  DocumentCategoryView,
  DocumentDetail,
  DocumentDownloadView,
  DocumentStats,
  DocumentSummary,
  ListQuery,
  MyAcknowledgementView,
  OpenedAcknowledgement,
  Paginated,
  PolicyQuizHistoryEntry,
  PolicyQuizResult,
  PolicyQuizSettingsView,
  PolicyQuizView,
  SubmitPolicyQuizInput,
  UpdatePolicyQuizSettingsInput,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { DOCUMENT_ENDPOINTS as E } from './api-endpoints.document';

type Payload = Record<string, unknown>;

/** Typed calls for documents, policies and acknowledgements. */
export function createDocumentServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<DocumentSummary>>(E.list, query),
    stats: () => api.get<DocumentStats>(E.stats),
    get: (id: string) => api.get<DocumentDetail>(E.one(id)),
    /** Metadata plus the first file, as a multipart form. */
    create: (form: FormData) => api.upload<DocumentDetail>(E.list, form),
    update: (id: string, data: Payload) => api.patch<DocumentDetail>(E.one(id), data),
    /** A new version of the document: a file plus its label and dates. */
    addVersion: (id: string, form: FormData) => api.upload<DocumentDetail>(E.versions(id), form),
    submit: (id: string, versionId: string) => api.post<DocumentDetail>(E.submit(id, versionId)),
    approve: (id: string, versionId: string, comments?: string) => api.post<DocumentDetail>(E.approve(id, versionId), { comments }),
    reject: (id: string, versionId: string, comments: string) => api.post<DocumentDetail>(E.reject(id, versionId), { comments }),
    publish: (id: string, versionId: string) => api.post<DocumentDetail>(E.publish(id, versionId)),
    archive: (id: string, reason: string) => api.post<DocumentDetail>(E.archive(id), { reason }),
    download: (id: string, versionId: string) => api.download(E.download(id, versionId)),
    readText: (id: string, versionId: string) => api.get<{ text: string | null; hasFile: boolean }>(E.text(id, versionId)),
    downloads: (id: string) => api.get<DocumentDownloadView[]>(E.downloads(id)),
    acknowledgementReport: (id: string) => api.get<AcknowledgementReport>(E.acknowledgementReport(id)),
    quizReview: (id: string) => api.get<PolicyQuizReview>(E.quizReview(id)),
    quizSettings: {
      get: () => api.get<PolicyQuizSettingsView>(E.quizSettings),
      update: (input: UpdatePolicyQuizSettingsInput) => api.patch<PolicyQuizSettingsView>(E.quizSettings, input),
      reset: () => api.post<PolicyQuizSettingsView>(E.resetQuizSettings),
    },
    activity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
    comment: (id: string, body: string) => api.post<ActivityView[]>(E.activity(id), { body }),
    categories: {
      list: (query?: ListQuery) => api.get<DocumentCategoryView[]>(E.categories, query),
      create: (data: Payload) => api.post<DocumentCategoryView>(E.categories, data),
      update: (id: string, data: Payload) => api.patch<DocumentCategoryView>(E.category(id), data),
      remove: (id: string) => api.delete(E.category(id)),
    },
    mine: {
      list: (query?: ListQuery) => api.get<Paginated<MyAcknowledgementView>>(E.myAcknowledgements, query),
      open: (id: string) => api.post<OpenedAcknowledgement>(E.openAcknowledgement(id)),
      file: (id: string) => api.download(E.acknowledgementFile(id)),
      acknowledge: (id: string) => api.post<MyAcknowledgementView>(E.acknowledge(id)),
      finishedReading: (id: string) => api.post<{ readToEnd: boolean }>(E.finishedReading(id)),
      quiz: (id: string) => api.post<PolicyQuizView>(E.policyQuiz(id)),
      submitQuiz: (id: string, input: SubmitPolicyQuizInput) => api.post<PolicyQuizResult>(E.policyQuizAnswers(id), input),
      quizHistory: () => api.get<PolicyQuizHistoryEntry[]>(E.myQuizHistory),
    },
  };
}

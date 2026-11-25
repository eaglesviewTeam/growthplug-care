import type { ImportAttachResult, ImportAttachmentStatus, ImportBatchDetail, ImportBatchSummary, ImportEntityView, ImportFileInspection, ImportPreview, ImportRollbackCheck, ImportRowView, ListQuery, Paginated } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { DATA_IMPORT_ENDPOINTS as E } from './api-endpoints.data-import';

/** Typed calls for data migration. */
export function createDataImportServices(api: ApiClient) {
  return {
    entities: () => api.get<ImportEntityView[]>(E.entities),
    template: (entity: string, example = false, format: 'csv' | 'xlsx' = 'csv') => api.download(`${E.template(entity)}?format=${format}${example ? '&example=true' : ''}`),
    inspect: (form: FormData) => api.upload<ImportFileInspection>(E.inspect, form),
    list: (query?: ListQuery) => api.get<Paginated<ImportBatchSummary>>(E.list, query),
    get: (id: string) => api.get<ImportBatchDetail>(E.one(id)),
    create: (form: FormData) => api.upload<ImportBatchDetail>(E.list, form),
    saveMapping: (id: string, mapping: Record<string, string>, expectedTotal?: number) => api.put<ImportBatchDetail>(E.mapping(id), { mapping, expectedTotal }),
    validate: (id: string) => api.post<ImportBatchDetail>(E.validate(id)),
    rows: (id: string, query?: ListQuery) => api.get<Paginated<ImportRowView>>(E.rows(id), query),
    exceptions: (id: string) => api.download(E.exceptions(id)),
    stage: (id: string) => api.post<ImportBatchDetail>(E.stage(id)),
    approve: (id: string) => api.post<ImportBatchDetail>(E.approve(id)),
    reject: (id: string, reason: string) => api.post<ImportBatchDetail>(E.reject(id), { reason }),
    runImport: (id: string) => api.post<ImportBatchDetail>(E.runImport(id)),
    signOff: (id: string, notes: string, expectedTotal?: number) => api.post<ImportBatchDetail>(E.signOff(id), { notes, expectedTotal }),
    preview: (id: string) => api.post<ImportPreview>(E.preview(id)),
    rollbackCheck: (id: string) => api.get<ImportRollbackCheck>(E.rollback(id)),
    rollback: (id: string, reason: string) => api.post<ImportBatchDetail>(E.rollback(id), { reason }),
    attachmentStatus: (id: string) => api.get<ImportAttachmentStatus>(E.attachments(id)),
    attachFiles: (id: string, form: FormData) => api.upload<ImportAttachResult>(E.attachments(id), form),
  };
}

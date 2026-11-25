import type { ListQuery, ReportDefinitionView, ReportExportFormat, ReportResult } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { REPORT_ENDPOINTS as E } from './api-endpoints.report';

/** Typed calls for reports. */
export function createReportServices(api: ApiClient) {
  const exportPath = (key: string, format: ReportExportFormat, filters: Record<string, string | undefined>) => {
    const query = new URLSearchParams({ format });
    for (const [name, value] of Object.entries(filters)) if (value) query.set(name, value);
    return `${E.exportFile(key)}?${query.toString()}`;
  };
  return {
    catalogue: () => api.get<ReportDefinitionView[]>(E.list),
    run: (key: string, query?: ListQuery) => api.get<ReportResult>(E.one(key), query),
    categories: (key: string) => api.get<string[]>(E.categories(key)),
    exportFile: (key: string, format: ReportExportFormat, filters: Record<string, string | undefined>) => api.download(exportPath(key, format, filters)),
  };
}

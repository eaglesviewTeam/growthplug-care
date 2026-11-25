'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import type { ReportDefinitionView, ReportResult } from '@growthplug-care/shared-types';
import { PageHeader, Paginator, formatDateTime } from '@growthplug-care/shared-ui';
import { ReportExportButtons } from '../../../../components/reports/ReportExportButtons';
import { ReportFilterBar } from '../../../../components/reports/ReportFilterBar';
import { ReportSummaryTiles } from '../../../../components/reports/ReportSummaryTiles';
import { ReportTable } from '../../../../components/reports/ReportTable';
import { REPORT_PAGE_SIZE } from '../../../../constants/reports';
import type { ReportFilterOptions, ReportFilterValues } from '../../../../interfaces/report.interface';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

const EMPTY_OPTIONS: ReportFilterOptions = { regions: [], homes: [], owners: [], categories: [] };

function RunReportView() {
  const reportKey = useSearchParams().get('key') ?? '';
  const homes = useCareHomeStore((state) => state.homes);
  const canExport = usePermission('report:export');
  const canListUsers = usePermission('user:view');
  const canListRegions = usePermission('region:view');
  const [definition, setDefinition] = useState<ReportDefinitionView | null>(null);
  const [filters, setFilters] = useState<ReportFilterValues>({});
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ReportResult | null>(null);
  const [options, setOptions] = useState<ReportFilterOptions>(EMPTY_OPTIONS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latest = useRef(0);

  useEffect(() => {
    services.reports.catalogue().then((all) => setDefinition(all.find((report) => report.key === reportKey) ?? null)).catch((failure) => setError(messageOf(failure)));
  }, [reportKey]);

  // Options for the dropdowns. Anything the person may not list is simply left out of the filter bar.
  useEffect(() => {
    if (!reportKey) return;
    services.reports.categories(reportKey).then((categories) => setOptions((current) => ({ ...current, categories }))).catch(() => undefined);
    if (canListRegions) services.regions.list(OPTIONS_QUERY).then((list) => setOptions((current) => ({ ...current, regions: list.data.map((region) => ({ value: region.id, label: region.name })) }))).catch(() => undefined);
    if (canListUsers) services.users.list(OPTIONS_QUERY).then((list) => setOptions((current) => ({ ...current, owners: list.data.filter((person) => person.accountStatus !== 'DEACTIVATED').map((person) => ({ value: person.id, label: person.displayName })) }))).catch(() => undefined);
  }, [reportKey, canListRegions, canListUsers]);

  useEffect(() => {
    setOptions((current) => ({ ...current, homes: homes.map((home) => ({ value: home.id, label: home.name })) }));
  }, [homes]);

  const load = useCallback(() => {
    if (!reportKey) return;
    const request = ++latest.current;
    setLoading(true);
    setError('');
    services.reports
      .run(reportKey, { ...filters, page, limit: REPORT_PAGE_SIZE })
      .then((next) => {
        if (request === latest.current) setResult(next);
      })
      .catch((failure) => {
        if (request === latest.current) setError(messageOf(failure));
      })
      .finally(() => {
        if (request === latest.current) setLoading(false);
      });
  }, [reportKey, filters, page]);

  useEffect(load, [load]);

  const changeFilters = (next: ReportFilterValues) => {
    setFilters(next);
    setPage(1);
  };

  if (!reportKey) return <div className="empty"><strong>Choose a report first</strong><div><Link href="/reports/">Back to reports</Link></div></div>;

  return (
    <>
      <PageHeader
        title={result?.title ?? definition?.title ?? 'Report'}
        subtitle={definition?.description}
        actions={<Link href="/reports/" className="btn">All reports</Link>}
      />
      {definition ? <ReportFilterBar definition={definition} values={filters} options={options} onChange={changeFilters} /> : null}
      {error ? <div className="alert r" role="alert" style={{ marginBottom: '1rem' }}>{error}</div> : null}
      {result ? <ReportSummaryTiles summary={result.summary} /> : null}
      <div className="card flush">
        <div className="row" style={{ justifyContent: 'space-between', gap: '.75rem', flexWrap: 'wrap', padding: '.9rem 1rem' }}>
          <span className="muted">{result ? `${result.meta.totalItems.toLocaleString('en-GB')} row${result.meta.totalItems === 1 ? '' : 's'} · updated ${formatDateTime(result.generatedAt)}` : 'Loading…'}</span>
          {canExport && result ? <ReportExportButtons reportKey={reportKey} filters={filters} /> : null}
        </div>
        {result ? <ReportTable columns={result.columns} rows={result.data} loading={loading} /> : loading ? <ReportTable columns={[]} rows={[]} loading /> : null}
        {result ? <Paginator page={result.meta.page} totalPages={result.meta.totalPages} totalItems={result.meta.totalItems} limit={result.meta.limit} onPageChange={setPage} /> : null}
      </div>
      {result?.note ? <p className="muted" style={{ marginTop: '.75rem' }}>{result.note}</p> : null}
    </>
  );
}

export default function RunReportPage() {
  return (
    <Suspense fallback={null}>
      <RunReportView />
    </Suspense>
  );
}

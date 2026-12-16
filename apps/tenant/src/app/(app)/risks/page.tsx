'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { RiskCategoryView, RiskHeatMap as RiskHeatMapData, RiskScoringModelView, RiskStats } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, ListToolbar, PageHeader, Paginator, RISK_LEVEL_TONES, SelectField, StatusFrom, describeDue, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { RiskCategoriesDialog } from '../../../components/risks/RiskCategoriesDialog';
import { RiskFormPanel } from '../../../components/risks/RiskFormPanel';
import { RiskHeatMap } from '../../../components/risks/RiskHeatMap';
import { RISK_BAND_OPTIONS, RISK_BASIS_OPTIONS, RISK_STATUS_OPTIONS, RISK_STATUS_TONES } from '../../../constants/risks';
import { services } from '../../../lib/api';
import { useOrganisationPermission, usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

function RisksView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('risk:create');
  const canConfigure = useOrganisationPermission('risk:configure');
  const [recording, setRecording] = useState(false);
  const [managingCategories, setManagingCategories] = useState(false);
  const [categories, setCategories] = useState<RiskCategoryView[]>([]);
  const [showMap, setShowMap] = useState(false);
  const [basis, setBasis] = useState('residual');
  const [cell, setCell] = useState<{ likelihood: number; impact: number } | null>(null);
  const [model, setModel] = useState<RiskScoringModelView | null>(null);
  const [heatMap, setHeatMap] = useState<RiskHeatMapData | null>(null);
  const [stats, setStats] = useState<RiskStats | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: params.get('status') ?? '', band: params.get('band') ?? '', category: '', reviewOverdue: params.get('reviewOverdue') ?? '', mine: params.get('mine') ?? '', careHomeId: careHomeContext });
  const query = { ...filters, ...(cell ? { cellLikelihood: String(cell.likelihood), cellImpact: String(cell.impact), basis } : {}) };
  const list = usePaginatedList((request) => services.risks.list(request), query);
  const categoryOptions = [...new Set(categories.map((entry) => entry.name))].map((name) => ({ value: name, label: name }));
  const homeFilter = filters['careHomeId'];
  useEffect(() => {
    services.risks.categories(homeFilter || undefined).then(setCategories).catch(() => setCategories([]));
  }, [homeFilter, managingCategories]);

  useEffect(() => {
    services.risks.scoringModel().then(setModel).catch(() => undefined);
  }, []);
  useEffect(() => {
    services.risks.stats().then(setStats).catch(() => undefined);
  }, [list.rows]);
  const loadMap = useCallback(() => {
    if (!showMap) return;
    services.risks.heatMap({ basis, careHomeId: filters['careHomeId'], category: filters['category'] }).then(setHeatMap).catch(() => undefined);
  }, [showMap, basis, filters]);
  useEffect(loadMap, [loadMap, list.rows]);

  return (
    <>
      <PageHeader
        title="Risk management"
        subtitle="Everything that could go wrong, how serious it is, and what is being done about it."
        actions={<>{canConfigure ? <Link href="/risks/settings/" className="btn">Scoring settings</Link> : null}{canCreate && model ? <button type="button" className="btn primary" onClick={() => setRecording(true)}>＋ Record a risk</button> : null}</>}
      />
      {stats ? (
        <div className="grid kpis">
          <KpiCard label="Open risks" value={stats.open} detail={stats.averageResidual === null ? undefined : `Average score ${stats.averageResidual}`} />
          <KpiCard label="Critical" value={stats.critical} tone={stats.critical ? 'r' : 'g'} onClick={() => setFilters({ ...filters, band: 'CRITICAL', status: '' })} />
          <KpiCard label="High" value={stats.high} tone={stats.high ? 'a' : 'g'} onClick={() => setFilters({ ...filters, band: 'HIGH', status: '' })} />
          <KpiCard label="Reviews overdue" value={stats.reviewsOverdue} tone={stats.reviewsOverdue ? 'r' : 'g'} onClick={() => setFilters({ ...filters, reviewOverdue: 'true' })} />
        </div>
      ) : null}
      {showMap ? (
        <div className="card">
          <div className="row between" style={{ marginBottom: '.8rem' }}>
            <h3 style={{ margin: 0 }}>Heat map</h3>
            <div style={{ minWidth: 220 }}><SelectField label="Show scores" value={basis} onChange={(value) => { setBasis(value); setCell(null); }} options={RISK_BASIS_OPTIONS} /></div>
          </div>
          {heatMap ? <RiskHeatMap data={heatMap} selected={cell} onSelect={setCell} /> : <div className="skeleton" style={{ height: 220 }} />}
          <p className="muted small-text" style={{ marginBottom: 0 }}>{cell ? 'Showing only the risks in the chosen box. Choose it again to clear.' : 'Choose a box to list the risks in it. Closed risks are left out.'}</p>
        </div>
      ) : null}
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search risks…" filters={[{ key: 'status', label: 'statuses', options: RISK_STATUS_OPTIONS }, { key: 'band', label: 'levels', options: RISK_BAND_OPTIONS }, { key: 'category', label: 'categories', options: categoryOptions }]}>
          <Select aria-label="Whose risks" value={filters['mine']} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} style={{ width: 'auto' }}>
            <option value="">All risks I can see</option>
            <option value="true">Only mine</option>
          </Select>
          <button type="button" className="btn small" onClick={() => setManagingCategories(true)}>Categories</button>
          <button type="button" className="btn small" aria-pressed={showMap} onClick={() => { setShowMap(!showMap); setCell(null); }}>{showMap ? 'Hide heat map' : 'Show heat map'}</button>
          {filters['reviewOverdue'] === 'true' ? <button type="button" className="btn small" onClick={() => setFilters({ ...filters, reviewOverdue: '' })}>Overdue reviews only ✕</button> : null}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/risks/detail/?id=${row.id}`)}
          emptyTitle="No risks to show"
          emptyHint={canCreate ? 'Record one to get started.' : undefined}
          columns={[
            { key: 'title', header: 'Risk', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.careHomeName} · {row.category}</div></> },
            { key: 'level', header: 'Level now', render: (row) => <span className="row" style={{ gap: '.4rem' }}><strong>{row.residualScore}</strong><StatusFrom map={RISK_LEVEL_TONES} value={row.residualBand} /></span> },
            { key: 'before', header: 'Before controls', render: (row) => <span className="muted">{row.inherentScore} · {RISK_LEVEL_TONES[row.inherentBand].label}</span> },
            { key: 'owner', header: 'Owner', render: (row) => row.ownerName },
            { key: 'review', header: 'Review', render: (row) => <span className={row.isReviewOverdue ? 'tone-r' : undefined}>{row.status === 'CLOSED' ? '—' : describeDue(row.reviewDate)}<div className="cell-sub">{formatDate(row.reviewDate)}</div></span> },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={RISK_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {managingCategories ? <RiskCategoriesDialog careHomeId={filters['careHomeId'] || undefined} onClose={() => setManagingCategories(false)} /> : null}
      {recording && model ? <RiskFormPanel model={model} onClose={() => setRecording(false)} onSaved={(risk) => router.push(`/risks/detail/?id=${risk.id}`)} /> : null}
    </>
  );
}

export default function RisksPage() {
  return (
    <Suspense fallback={null}>
      <RisksView />
    </Suspense>
  );
}

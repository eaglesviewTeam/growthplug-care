'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { AssessmentFrameworkView, ComplianceCategoryView, ComplianceRegisterRow, ComplianceScore, KloeView, QualityStatementView, RegulationView } from '@growthplug-care/shared-types';
import {
  COMPLIANCE_STATUS_TONES,
  DataTable,
  KpiCard,
  ListToolbar,
  PageHeader,
  Paginator,
  RISK_LEVEL_TONES,
  ScoreRing,
  StatusBadge,
  StatusFrom,
  describeDue,
  formatDate,
  usePaginatedList,
} from '@growthplug-care/shared-ui';
import { CqcDomainBadges } from '../../../../components/compliance/CqcDomainBadges';
import { CQC_DOMAIN_OPTIONS, CQC_RATING_OPTIONS } from '../../../../constants/cqc';
import { COMPLIANCE_STATUS_OPTIONS, RISK_LEVEL_OPTIONS } from '../../../../constants/list-filters';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

function RegisterView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('compliance:create');
  const [categories, setCategories] = useState<ComplianceCategoryView[]>([]);
  const [catalogue, setCatalogue] = useState<{ frameworks: AssessmentFrameworkView[]; statements: QualityStatementView[]; kloes: KloeView[]; regulations: RegulationView[] }>({ frameworks: [], statements: [], kloes: [], regulations: [] });
  const [score, setScore] = useState<ComplianceScore | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({
    search: '',
    status: params.get('status') ?? '',
    riskLevel: '',
    categoryId: '',
    cqcDomain: params.get('cqcDomain') ?? '',
    frameworkId: '',
    qualityStatementId: '',
    kloeId: '',
    regulationId: params.get('regulationId') ?? '',
    indicativeRating: '',
    overdue: params.get('overdue') ?? '',
    awaitingApproval: params.get('awaitingApproval') ?? '',
    careHomeId: params.get('careHomeId') ?? careHomeContext,
  });
  const list = usePaginatedList<ComplianceRegisterRow>((query) => services.compliance.register(query), filters);

  useEffect(() => {
    services.compliance.categories().then(setCategories).catch(() => undefined);
    Promise.all([services.cqc.frameworks(), services.cqc.qualityStatements(), services.cqc.kloes(), services.cqc.regulations()])
      .then(([frameworks, statements, kloes, regulations]) => setCatalogue({ frameworks, statements, kloes, regulations }))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!params.get('careHomeId')) setFilters((current) => ({ ...current, careHomeId: careHomeContext }));
  }, [careHomeContext, params]);
  const scoreHome = filters['careHomeId'];
  const scoreCategory = filters['categoryId'];
  useEffect(() => {
    services.compliance.score({ careHomeId: scoreHome || undefined, categoryId: scoreCategory || undefined }).then(setScore).catch(() => setScore(null));
  }, [scoreHome, scoreCategory]);

  const flags = [filters['overdue'] === 'true' && 'Overdue reviews only', filters['awaitingApproval'] === 'true' && 'Waiting for approval only'].filter(Boolean) as string[];

  return (
    <>
      <PageHeader
        title="Compliance Register"
        subtitle="Every requirement, its owner and its latest review. Each one is reviewed, evidenced and approved."
        actions={
          <>
            {canCreate ? <Link href="/compliance/new/" className="btn primary">＋ Add requirement</Link> : null}
          </>
        }
      />
      {score ? (
        <div className="grid kpis">
          <div className="kpi score">
            <ScoreRing score={score.score} label="Compliance score" />
            <div><div className="label">Compliance score</div><div className="detail">{score.breakdown.COMPLIANT} of {score.applicable} that apply</div></div>
          </div>
          <KpiCard label="Partly compliant" value={score.breakdown.PARTIALLY_COMPLIANT} tone="a" onClick={() => setFilters({ ...filters, status: 'PARTIALLY_COMPLIANT' })} />
          <KpiCard label="Not compliant" value={score.breakdown.NON_COMPLIANT} tone={score.breakdown.NON_COMPLIANT ? 'r' : 'g'} onClick={() => setFilters({ ...filters, status: 'NON_COMPLIANT' })} />
          <KpiCard label="Not assessed yet" value={score.breakdown.NOT_ASSESSED} tone={score.breakdown.NOT_ASSESSED ? 'a' : 'g'} onClick={() => setFilters({ ...filters, status: 'NOT_ASSESSED' })} />
        </div>
      ) : null}
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search requirements…"
          filters={[
            { key: 'status', label: 'statuses', options: COMPLIANCE_STATUS_OPTIONS },
            { key: 'riskLevel', label: 'risk levels', options: RISK_LEVEL_OPTIONS },
            { key: 'categoryId', label: 'categories', options: categories.map((category) => ({ value: category.id, label: category.name })) },
            { key: 'cqcDomain', label: 'CQC domains', options: CQC_DOMAIN_OPTIONS },
            { key: 'frameworkId', label: 'assessment frameworks', options: catalogue.frameworks.map((item) => ({ value: item.id, label: item.name })) },
            { key: 'qualityStatementId', label: 'quality statements', options: catalogue.statements.map((item) => ({ value: item.id, label: `${item.reference} · ${item.title}` })) },
            { key: 'kloeId', label: 'KLOEs', options: catalogue.kloes.map((item) => ({ value: item.id, label: `${item.reference} · ${item.question}` })) },
            { key: 'regulationId', label: 'regulations', options: catalogue.regulations.map((item) => ({ value: item.id, label: `${item.reference} · ${item.title}` })) },
            { key: 'indicativeRating', label: 'indicative ratings', options: CQC_RATING_OPTIONS },
          ]}
        >
          {flags.map((flag) => <button key={flag} type="button" className="btn small" onClick={() => setFilters({ ...filters, overdue: '', awaitingApproval: '' })}>{flag} ✕</button>)}
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.assignmentId}
          onRowClick={(row) => router.push(`/compliance/detail/?id=${row.assignmentId}`)}
          emptyTitle="No requirements match"
          emptyHint={canCreate ? 'Add your first requirement to start building the register.' : 'Try a different filter.'}
          columns={[
            { key: 'title', header: 'Requirement', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference}</div></> },
            { key: 'category', header: 'Category', render: (row) => row.categoryName },
            { key: 'regulation', header: 'Regulation / framework', render: (row) => row.regulationReference ?? <span className="muted">—</span> },
            { key: 'cqc', header: 'Related CQC domain', render: (row) => <CqcDomainBadges domains={row.cqcDomains} /> },
            { key: 'home', header: 'Care home', render: (row) => row.careHomeName },
            { key: 'owner', header: 'Owner', render: (row) => row.ownerName ?? <span className="muted">Not assigned</span> },
            { key: 'risk', header: 'Risk', render: (row) => <StatusFrom map={RISK_LEVEL_TONES} value={row.riskLevel} /> },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={COMPLIANCE_STATUS_TONES} value={row.status} /> },
            {
              key: 'next',
              header: 'Next review',
              render: (row) => (row.pendingApproval ? <StatusBadge tone="b">Waiting for approval</StatusBadge> : <span className={row.isOverdue ? 'tone-r' : undefined}>{describeDue(row.nextReviewDate)}<div className="cell-sub">{formatDate(row.nextReviewDate)}</div></span>),
            },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}

export default function CompliancePage() {
  return (
    <Suspense fallback={null}>
      <RegisterView />
    </Suspense>
  );
}

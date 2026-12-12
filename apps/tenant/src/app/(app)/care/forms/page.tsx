'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { CareFormCategoryView, CareFormSummary } from '@growthplug-care/shared-types';
import { CARE_FORM_STAGE_LABELS, CARE_FORM_APPROVER_LABELS } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { CategoryPanel } from '../../../../components/care/forms/CategoryPanel';
import { NewFormPanel } from '../../../../components/care/forms/NewFormPanel';
import { DEFAULT_FORMS_EXPLANATION, FORM_STAGE_OPTIONS, FORM_STATUS_OPTIONS, FORM_STATUS_TONES } from '../../../../constants/care-forms';
import { services } from '../../../../lib/api';
import { useOrganisationPermission, usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function CareFormsPage() {
  const router = useRouter();
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canConfigureHere = usePermission('clinical:configure', careHomeId || undefined);
  const canConfigureOrganisation = useOrganisationPermission('clinical:configure');
  const canConfigure = careHomeId ? canConfigureHere : canConfigureOrganisation;
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', categoryId: '', stage: '', status: '' });
  const [categories, setCategories] = useState<CareFormCategoryView[]>([]);
  const [panel, setPanel] = useState<'form' | 'categories' | null>(null);
  const list = usePaginatedList<CareFormSummary>((query) => services.careForms.list(query), { ...filters, careHomeId });

  useEffect(() => {
    services.careForms.categories(careHomeId || undefined).then(setCategories).catch(() => setCategories([]));
  }, [careHomeId, list.totalItems]);

  async function addDefaults() {
    try {
      const { added } = await services.careForms.installDefaults();
      toast(added ? `${added} forms added.` : 'You already have all the default forms.');
      list.reload();
    } catch (failure) {
      toast(messageOf(failure));
    }
  }

  return (
    <>
      <PageHeader
        title="Care forms"
        subtitle="The categories, forms and questions used for assessments. A care home can keep its own copy of any form."
        actions={canConfigure ? <>{!careHomeId ? <button type="button" className="btn" onClick={addDefaults} title={DEFAULT_FORMS_EXPLANATION}>Add GrowthPlug default forms</button> : null}<button type="button" className="btn" onClick={() => setPanel('categories')}>Categories</button><button type="button" className="btn primary" onClick={() => setPanel('form')}>New form</button></> : undefined}
      />
      {canConfigure && !careHomeId ? <p className="muted small-text" style={{ margin: '0 0 .75rem' }}><strong>Add GrowthPlug default forms:</strong> {DEFAULT_FORMS_EXPLANATION}</p> : null}
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search forms…" filters={[{ key: 'categoryId', label: 'categories', options: categories.map((category) => ({ value: category.id, label: category.name })) }, { key: 'stage', label: 'stages', options: FORM_STAGE_OPTIONS }, { key: 'status', label: 'statuses', options: FORM_STATUS_OPTIONS }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/care/forms/detail/?id=${row.id}`)}
          emptyTitle="No forms yet"
          emptyHint="Start with GrowthPlug's default forms, then change them to suit your homes."
          columns={[
            { key: 'name', header: 'Form', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.categoryName} · {row.questionCount} questions</div></> },
            { key: 'stage', header: 'Part of the care journey', render: (row) => row.stages.map((stage) => CARE_FORM_STAGE_LABELS[stage]).join(', ') },
            { key: 'approval', header: 'Approval', render: (row) => (row.approvalRequired ? (row.approverName ?? CARE_FORM_APPROVER_LABELS[row.approverType]) : 'Not needed') },
            { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={FORM_STATUS_TONES} value={row.status} />{row.hasUnpublishedChanges ? <div className="cell-sub">Changes not published</div> : null}</> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {panel === 'form' ? <NewFormPanel careHomeId={careHomeId} categories={categories} onClose={() => setPanel(null)} /> : null}
      {panel === 'categories' ? <CategoryPanel careHomeId={careHomeId} categories={categories} onChange={setCategories} onClose={() => { setPanel(null); list.reload(); }} /> : null}
    </>
  );
}

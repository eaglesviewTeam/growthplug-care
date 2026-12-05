'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { CareFormCategoryView, CareFormSummary } from '@growthplug-care/shared-types';
import { CARE_FORM_STAGE_LABELS } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, SelectField, StatusFrom, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { CareTabs } from '../../../../components/care/CareTabs';
import { CategoryPanel } from '../../../../components/care/forms/CategoryPanel';
import { NewFormPanel } from '../../../../components/care/forms/NewFormPanel';
import { FORM_STAGE_OPTIONS, FORM_STATUS_OPTIONS, FORM_STATUS_TONES } from '../../../../constants/care-forms';
import { services } from '../../../../lib/api';
import { useOrganisationPermission, usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function CareFormsPage() {
  const router = useRouter();
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const homes = useCareHomeStore((state) => state.homes);
  const setCareHomeId = useCareHomeStore((state) => state.setCareHomeId);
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
        actions={canConfigure ? <>{!careHomeId ? <button type="button" className="btn" onClick={addDefaults}>Add GrowthPlug default forms</button> : null}<button type="button" className="btn" onClick={() => setPanel('categories')}>Categories</button><button type="button" className="btn primary" onClick={() => setPanel('form')}>New form</button></> : undefined}
      />
      <CareTabs />
      <div className="card">
        <SelectField label="Showing the forms used by" value={careHomeId} onChange={setCareHomeId} options={[{ value: '', label: 'The whole organisation' }, ...homes.map((home) => ({ value: home.id, label: home.name }))]} />
      </div>
      <div className="card flush" style={{ marginTop: '1rem' }}>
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
            { key: 'stage', header: 'Stage', render: (row) => CARE_FORM_STAGE_LABELS[row.stage] },
            { key: 'owner', header: 'Belongs to', render: (row) => row.careHomeName ?? 'Organisation' },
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

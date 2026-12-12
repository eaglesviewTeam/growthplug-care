'use client';

import { useState } from 'react';
import { DEFAULT_CARE_FORMS, allQuestions, type CareFormDefault } from '@growthplug-care/shared-types';
import { DataTable, PageHeader, toast } from '@growthplug-care/shared-ui';
import { FormPreviewPanel } from '../../../../../components/care/forms/FormPreviewPanel';
import { DEFAULT_FORMS_EXPLANATION } from '../../../../../constants/care-forms';
import { services } from '../../../../../lib/api';
import { useOrganisationPermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';

/** The forms GrowthPlug publishes for every organisation. Preview one, or add them to the company's own forms. */
export default function PlatformFormsPage() {
  const canConfigure = useOrganisationPermission('clinical:configure');
  const [previewing, setPreviewing] = useState<CareFormDefault | null>(null);
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      const { added } = await services.careForms.installDefaults();
      toast(added ? `${added} forms added to your company forms.` : 'You already have all the default forms.');
    } catch (failure) {
      toast(messageOf(failure), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Platform forms" subtitle="Forms created by GrowthPlug and available to every care organisation." actions={canConfigure ? <button type="button" className="btn primary" onClick={add} disabled={busy} title={DEFAULT_FORMS_EXPLANATION}>Add to company forms</button> : undefined} />
      <p className="muted small-text" style={{ margin: '0 0 .75rem' }}>{DEFAULT_FORMS_EXPLANATION}</p>
      <div className="card flush">
        <DataTable
          loading={false}
          rows={DEFAULT_CARE_FORMS as unknown as CareFormDefault[]}
          rowKey={(row) => row.key}
          onRowClick={(row) => setPreviewing(row)}
          emptyTitle="No platform forms"
          columns={[
            { key: 'name', header: 'Form', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.category} · {allQuestions(row.definition).length} questions</div></> },
            { key: 'preview', header: '', render: (row) => <button type="button" className="btn small" onClick={(event) => { event.stopPropagation(); setPreviewing(row); }}>Preview</button> },
          ]}
        />
      </div>
      {previewing ? <FormPreviewPanel name={previewing.name} definition={previewing.definition} onClose={() => setPreviewing(null)} /> : null}
    </>
  );
}

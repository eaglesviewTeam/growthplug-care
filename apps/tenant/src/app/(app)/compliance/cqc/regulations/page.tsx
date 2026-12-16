'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { RegulationView } from '@growthplug-care/shared-types';
import { DataTable, ModalDialog, MultiSelectField, PageHeader, StatusBadge, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { CqcDomainBadges } from '../../../../../components/compliance/CqcDomainBadges';
import { CQC_DOMAIN_OPTIONS } from '../../../../../constants/cqc';
import { services } from '../../../../../lib/api';
import { useOrganisationPermission } from '../../../../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../../../lib/validation';

const blankForm = { reference: '', title: '', description: '', expectedEvidence: '', domains: [] as string[] };

export default function RegulationsPage() {
  const router = useRouter();
  const canConfigure = useOrganisationPermission('compliance:configure');
  const [rows, setRows] = useState<RegulationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [popupOpen, setPopupOpen] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => services.cqc.regulations().then(setRows).catch((error) => toast(messageOf(error), 'error')).finally(() => setLoading(false)), []);
  useEffect(() => { void load(); }, [load]);

  async function add() {
    const found = validateFields({ reference: form.reference, title: form.title }, { reference: [rules.required('A reference')], title: [rules.required('A title'), rules.minLength(3, 'The title')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      setRows(await services.cqc.createRegulation({ ...form, description: form.description || undefined, expectedEvidence: form.expectedEvidence || undefined, domains: form.domains }));
      setForm(blankForm);
      setPopupOpen(false);
      toast('Regulation added.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Regulatory Requirements"
        subtitle="The central library of regulations. Each has its own page with its wording history, the framework items it relates to and where it applies."
        actions={<><Link href="/compliance/cqc/" className="btn">← Back</Link>{canConfigure ? <button type="button" className="btn primary" onClick={() => { setErrors({}); setPopupOpen(true); }}>＋ Add regulation</button> : null}</>}
      />
      {rows.some((row) => row.isSample) ? <div className="alert b"><span><strong>What “Sample” means.</strong> A regulation marked Sample carries demo wording that nobody has checked against the official text. Open it, check or correct the wording and save, and the Sample mark goes away. Earlier wording can always be restored from its version history.</span></div> : null}
      <div className="card flush">
        <DataTable
          loading={loading}
          rows={rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/compliance/cqc/regulations/detail/?id=${row.id}`)}
          emptyTitle="No regulations yet"
          emptyHint={canConfigure ? 'Use “Add regulation” above to add the first one.' : 'An administrator can add them.'}
          columns={[
            { key: 'reference', header: 'Regulation', render: (row) => <strong>{row.reference}</strong> },
            { key: 'title', header: 'Title', render: (row) => row.title },
            { key: 'domains', header: 'CQC domains', render: (row) => <CqcDomainBadges domains={row.domains} /> },
            { key: 'count', header: 'Requirements', render: (row) => row.requirementCount },
            { key: 'version', header: 'Version', render: (row) => `v${row.version}` },
            { key: 'status', header: 'Status', render: (row) => <><StatusBadge tone={row.isActive ? 'g' : 'n'}>{row.isActive ? 'In use' : 'Retired'}</StatusBadge>{row.isSample ? <> <span title="Sample: demo wording that has not been checked against the official regulation. It stops showing once the wording is edited."><StatusBadge tone="n">Sample</StatusBadge></span></> : null}</> },
          ]}
        />
      </div>
      <ModalDialog open={popupOpen} title="Add a regulation" onClose={() => !busy && setPopupOpen(false)} footer={<><button type="button" className="btn" onClick={() => setPopupOpen(false)} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={add} disabled={busy}>{busy ? 'Adding…' : 'Add regulation'}</button></>}>
        <div className="form-grid">
          <TextField label="Legal reference" value={form.reference} onChange={(value) => setForm({ ...form, reference: value })} error={errors['reference']} placeholder="e.g. Regulation 12" required />
          <TextField label="Title" value={form.title} onChange={(value) => setForm({ ...form, title: value })} error={errors['title']} placeholder="e.g. Safe care and treatment" required />
        </div>
        <TextAreaField label="Description of the legal requirements" value={form.description} onChange={(value) => setForm({ ...form, description: value })} rows={4} />
        <MultiSelectField label="Relevant CQC domains" options={CQC_DOMAIN_OPTIONS} value={form.domains} onChange={(domains) => setForm({ ...form, domains })} placeholder="Select domains" />
        <TextAreaField label="Expected evidence" value={form.expectedEvidence} onChange={(value) => setForm({ ...form, expectedEvidence: value })} rows={2} />
      </ModalDialog>
    </>
  );
}

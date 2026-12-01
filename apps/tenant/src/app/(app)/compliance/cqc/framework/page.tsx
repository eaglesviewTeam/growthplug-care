'use client';

import { useCallback, useEffect, useState } from 'react';
import { type AssessmentFrameworkView, type CqcDomain, type KloeView, type QualityStatementView, type RegulationView } from '@growthplug-care/shared-types';
import { DataTable, ModalDialog, PageHeader, SelectField, StatusFrom, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { FrameworkItemDialog } from '../../../../../components/compliance/FrameworkItemDialog';
import { CQC_DOMAIN_LABELS } from '../../../../../constants/cqc';
import { ITEM_STATUS_TONES } from '../../../../../constants/cqc-ui';
import { services } from '../../../../../lib/api';
import { useOrganisationPermission } from '../../../../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../../../lib/validation';

type Kind = 'STATEMENT' | 'KLOE';

export default function FrameworkPage() {
  const canConfigure = useOrganisationPermission('compliance:configure');
  const [frameworks, setFrameworks] = useState<AssessmentFrameworkView[]>([]);
  const [frameworkId, setFrameworkId] = useState('');
  const [statements, setStatements] = useState<QualityStatementView[]>([]);
  const [kloes, setKloes] = useState<KloeView[]>([]);
  const [summary, setSummary] = useState<Array<{ domain: CqcDomain; statements: number; kloes: number }>>([]);
  const [regulations, setRegulations] = useState<RegulationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<{ kind: Kind; existing: QualityStatementView | KloeView | null } | null>(null);
  const [newFrameworkOpen, setNewFrameworkOpen] = useState(false);
  const [newFramework, setNewFramework] = useState({ name: '', description: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  const loadItems = useCallback(async (id: string) => {
    if (!id) { setStatements([]); setKloes([]); setSummary([]); return; }
    const [s, k, totals] = await Promise.all([services.cqc.qualityStatements({ frameworkId: id }), services.cqc.kloes({ frameworkId: id }), services.cqc.frameworkSummary(id)]);
    setStatements(s); setKloes(k); setSummary(totals);
  }, []);

  useEffect(() => {
    services.cqc.regulations().then(setRegulations).catch(() => undefined);
    services.cqc.frameworks()
      .then((rows) => { setFrameworks(rows); setFrameworkId((current) => current || rows.find((row) => row.statementCount > 0)?.id || rows[0]?.id || ''); })
      .catch((error) => toast(messageOf(error), 'error'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { loadItems(frameworkId).catch((error) => toast(messageOf(error), 'error')); }, [frameworkId, loadItems]);

  const saved = (kind: Kind, list: Array<QualityStatementView | KloeView>) => {
    if (kind === 'STATEMENT') setStatements(list as QualityStatementView[]); else setKloes(list as KloeView[]);
    services.cqc.frameworkSummary(frameworkId).then(setSummary).catch(() => undefined);
    services.cqc.frameworks().then(setFrameworks).catch(() => undefined);
  };
  const change = async (kind: Kind, id: string, patch: Record<string, unknown>) => {
    try { saved(kind, kind === 'STATEMENT' ? await services.cqc.updateQualityStatement(id, patch) : await services.cqc.updateKloe(id, patch)); } catch (error) { toast(messageOf(error), 'error'); }
  };

  async function addFramework() {
    const found = validateFields(newFramework, { name: [rules.required('A name'), rules.minLength(2, 'The name')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const created = await services.cqc.createFramework({ ...newFramework, description: newFramework.description || undefined });
      setFrameworks((current) => [...current, created]);
      setFrameworkId(created.id);
      setNewFramework({ name: '', description: '' });
      setNewFrameworkOpen(false);
      toast('Framework added.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const actionsFor = (kind: Kind) => (row: QualityStatementView | KloeView) => (
    <div className="row" style={{ justifyContent: 'flex-end' }}>
      <button type="button" className="btn small" onClick={() => setDialog({ kind, existing: row })}>Edit</button>
      {row.status === 'DRAFT' ? <button type="button" className="btn small primary" onClick={() => change(kind, row.id, { status: 'PUBLISHED' })}>Publish</button> : null}
      {row.status === 'ARCHIVED' ? <button type="button" className="btn small" onClick={() => change(kind, row.id, { status: 'PUBLISHED' })}>Restore</button> : <button type="button" className="btn small" onClick={() => change(kind, row.id, { status: 'ARCHIVED' })}>Archive</button>}
    </div>
  );
  const common = [
    { key: 'reference', header: 'Reference', render: (row: QualityStatementView | KloeView) => <strong>{row.reference}</strong> },
  ];
  const tail = (kind: Kind) => [
    { key: 'domain', header: 'Domain', render: (row: QualityStatementView | KloeView) => CQC_DOMAIN_LABELS[row.domain] },
    { key: 'version', header: 'Version', render: (row: QualityStatementView | KloeView) => `v${row.version}` },
    { key: 'count', header: 'Requirements', render: (row: QualityStatementView | KloeView) => row.requirementCount },
    { key: 'status', header: 'Status', render: (row: QualityStatementView | KloeView) => <StatusFrom map={ITEM_STATUS_TONES} value={row.status} /> },
    ...(canConfigure ? [{ key: 'action', header: '', render: actionsFor(kind) }] : []),
  ];
  const totals = summary.reduce((sum, row) => ({ statements: sum.statements + row.statements, kloes: sum.kloes + row.kloes }), { statements: 0, kloes: 0 });

  return (
    <>
      <PageHeader
        title="Quality Statements & KLOEs"
        subtitle="The framework library. Assessments copy published items when they start, so changes here never alter an assessment already done."
        actions={canConfigure ? <button type="button" className="btn primary" onClick={() => { setErrors({}); setNewFrameworkOpen(true); }}>＋ Add framework</button> : null}
      />
      <div className="stack">
        {frameworks.find((item) => item.id === frameworkId)?.isSample ? (
          <div className="alert b">
            <span><strong>Sample content.</strong> The statements, KLOEs and questions in this framework are demo wording, not the official text. Replace or check them before anyone relies on them.</span>
            {canConfigure ? <button type="button" className="btn small" onClick={() => services.cqc.updateFramework(frameworkId, { isSample: false }).then(setFrameworks).catch((error) => toast(messageOf(error), 'error'))}>I have checked the wording</button> : null}
          </div>
        ) : null}
        {frameworks.length ? <div className="card" style={{ maxWidth: 560 }}><SelectField label="Framework" value={frameworkId} onChange={setFrameworkId} options={frameworks.map((item) => ({ value: item.id, label: `${item.name} (${item.statementCount} statements, ${item.kloeCount} KLOEs)` }))} /></div> : null}

        {frameworkId ? (
          <>
            <section className="card flush" aria-labelledby="summary-title">
              <div style={{ padding: '1rem 1.1rem 0' }}><h2 id="summary-title" style={{ margin: 0, fontSize: '1.05rem' }}>Published items by domain</h2></div>
              <DataTable
                loading={loading}
                rows={[...summary.map((row) => ({ key: row.domain, label: CQC_DOMAIN_LABELS[row.domain], statements: row.statements, kloes: row.kloes })), { key: 'total', label: 'Total', statements: totals.statements, kloes: totals.kloes }]}
                rowKey={(row) => row.key}
                emptyTitle="Nothing published yet"
                columns={[
                  { key: 'domain', header: 'Domain', render: (row) => (row.key === 'total' ? <strong>{row.label}</strong> : row.label) },
                  { key: 's', header: 'Quality Statements', render: (row) => (row.key === 'total' ? <strong>{row.statements}</strong> : row.statements) },
                  { key: 'k', header: 'KLOEs', render: (row) => (row.key === 'total' ? <strong>{row.kloes}</strong> : row.kloes) },
                ]}
              />
            </section>

            <section className="card flush" aria-labelledby="qs-title">
              <div className="row between" style={{ padding: '1rem 1.1rem .4rem' }}>
                <h2 id="qs-title" style={{ margin: 0, fontSize: '1.05rem' }}>Quality statements</h2>
                {canConfigure ? <button type="button" className="btn small primary" onClick={() => setDialog({ kind: 'STATEMENT', existing: null })}>＋ Add quality statement</button> : null}
              </div>
              <DataTable loading={loading} rows={statements} rowKey={(row) => row.id} emptyTitle="No quality statements yet" emptyHint={canConfigure ? 'Use the button above to add one.' : undefined}
                columns={[...common, { key: 'title', header: 'Statement', render: (row) => <><div>{(row as QualityStatementView).title}</div>{row.regulations.length ? <div className="cell-sub">{row.regulations.map((regulation) => regulation.reference).join(', ')}</div> : null}</> }, ...tail('STATEMENT')]} />
            </section>

            <section className="card flush" aria-labelledby="kloe-title">
              <div className="row between" style={{ padding: '1rem 1.1rem .4rem' }}>
                <h2 id="kloe-title" style={{ margin: 0, fontSize: '1.05rem' }}>Key lines of enquiry (KLOEs)</h2>
                {canConfigure ? <button type="button" className="btn small primary" onClick={() => setDialog({ kind: 'KLOE', existing: null })}>＋ Add KLOE</button> : null}
              </div>
              <DataTable loading={loading} rows={kloes} rowKey={(row) => row.id} emptyTitle="No KLOEs yet" emptyHint={canConfigure ? 'Use the button above to add one.' : undefined}
                columns={[...common, { key: 'question', header: 'Question', render: (row) => <><div>{(row as KloeView).question}</div>{row.regulations.length ? <div className="cell-sub">{row.regulations.map((regulation) => regulation.reference).join(', ')}</div> : null}</> }, ...tail('KLOE')]} />
            </section>
          </>
        ) : !loading ? <div className="card empty"><strong>No framework yet</strong><p>{canConfigure ? 'Use “Add framework” above to start entering quality statements and KLOEs.' : 'An administrator can add one.'}</p></div> : null}
      </div>

      <FrameworkItemDialog open={!!dialog} kind={dialog?.kind ?? 'STATEMENT'} frameworkId={frameworkId} existing={dialog?.existing ?? null} regulations={regulations} onClose={() => setDialog(null)} onSaved={saved} />
      <ModalDialog open={newFrameworkOpen} title="Add a framework" onClose={() => !busy && setNewFrameworkOpen(false)} footer={<><button type="button" className="btn" onClick={() => setNewFrameworkOpen(false)} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={addFramework} disabled={busy}>{busy ? 'Saving…' : 'Add framework'}</button></>}>
        <TextField label="Name" value={newFramework.name} onChange={(value) => setNewFramework({ ...newFramework, name: value })} error={errors['name']} placeholder="e.g. CQC single assessment framework" required />
        <TextAreaField label="Description" value={newFramework.description} onChange={(value) => setNewFramework({ ...newFramework, description: value })} rows={3} />
      </ModalDialog>
    </>
  );
}

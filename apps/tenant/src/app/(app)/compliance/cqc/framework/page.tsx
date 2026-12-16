'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { PLATFORM_FRAMEWORKS, type AssessmentFrameworkView, type CqcDomain, type RegulationView } from '@growthplug-care/shared-types';
import { ConfirmDialog, DataTable, PageHeader, SelectField, StatusBadge, toast } from '@growthplug-care/shared-ui';
import { FrameworkBulkUploadDialog } from '../../../../../components/compliance/FrameworkBulkUploadDialog';
import { FrameworkDetailsDialog } from '../../../../../components/compliance/FrameworkDetailsDialog';
import { FrameworkItemDialog } from '../../../../../components/compliance/FrameworkItemDialog';
import { FrameworkItemList } from '../../../../../components/compliance/FrameworkItemList';
import { CQC_DOMAIN_LABELS } from '../../../../../constants/cqc';
import { FRAMEWORK_ITEM_STATUS_FILTERS, FRAMEWORK_PAGE_COPY, type FrameworkItemStatusFilter } from '../../../../../constants/frameworks';
import type { FrameworkConfirmation, FrameworkItem } from '../../../../../interfaces/framework.interface';
import { services } from '../../../../../lib/api';
import { useOrganisationPermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';

export default function FrameworkPage() {
  const canConfigure = useOrganisationPermission('compliance:configure');
  const [frameworks, setFrameworks] = useState<AssessmentFrameworkView[]>([]);
  const [frameworkId, setFrameworkId] = useState('');
  const [items, setItems] = useState<FrameworkItem[]>([]);
  const [summary, setSummary] = useState<Array<{ domain: CqcDomain; statements: number; kloes: number }>>([]);
  const [regulations, setRegulations] = useState<RegulationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<FrameworkItemStatusFilter>('ALL');
  const [domainFilter, setDomainFilter] = useState<CqcDomain | ''>('');
  const [itemDialog, setItemDialog] = useState<{ existing: FrameworkItem | null } | null>(null);
  const [detailsDialog, setDetailsDialog] = useState<{ framework: AssessmentFrameworkView | null } | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<FrameworkConfirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const framework = frameworks.find((entry) => entry.id === frameworkId) ?? null;
  const isStatement = framework?.itemKind !== 'KLOE';

  const loadItems = useCallback(async (selected: AssessmentFrameworkView | null) => {
    if (!selected) { setItems([]); setSummary([]); return; }
    const [list, totals] = await Promise.all([
      selected.itemKind === 'KLOE' ? services.cqc.kloes({ frameworkId: selected.id }) : services.cqc.qualityStatements({ frameworkId: selected.id }),
      services.cqc.frameworkSummary(selected.id),
    ]);
    setItems([...list].sort((first, second) => first.sortOrder - second.sortOrder));
    setSummary(totals);
  }, []);

  const loadFrameworks = useCallback(async () => {
    const rows = await services.cqc.frameworks();
    setFrameworks(rows);
    setFrameworkId((current) => (rows.some((row) => row.id === current) ? current : rows.find((row) => row.isActive && row.statementCount + row.kloeCount > 0)?.id || rows[0]?.id || ''));
  }, []);

  useEffect(() => {
    services.cqc.regulations().then(setRegulations).catch(() => undefined);
    loadFrameworks().catch((error) => toast(messageOf(error), 'error')).finally(() => setLoading(false));
  }, [loadFrameworks]);
  // Reload items only when the chosen framework changes, not when its counts refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadItems(framework).catch((error) => toast(messageOf(error), 'error')); }, [frameworkId, framework?.itemKind, loadItems]);

  const refreshCounts = () => {
    services.cqc.frameworks().then(setFrameworks).catch(() => undefined);
    if (frameworkId) services.cqc.frameworkSummary(frameworkId).then(setSummary).catch(() => undefined);
  };
  const saved = (list: FrameworkItem[]) => { setItems([...list].sort((first, second) => first.sortOrder - second.sortOrder)); refreshCounts(); };

  async function changeStatus(item: FrameworkItem, status: 'PUBLISHED' | 'ARCHIVED') {
    try { saved(isStatement ? await services.cqc.updateQualityStatement(item.id, { status }) : await services.cqc.updateKloe(item.id, { status })); } catch (error) { toast(messageOf(error), 'error'); }
  }

  async function reorder(next: FrameworkItem[]) {
    const previous = items;
    setItems(next);
    try {
      const ids = next.map((item) => item.id);
      await (isStatement ? services.cqc.reorderQualityStatements(ids) : services.cqc.reorderKloes(ids));
    } catch (error) {
      setItems(previous);
      toast(messageOf(error), 'error');
    }
  }

  const missingPlatform = useMemo(() => PLATFORM_FRAMEWORKS.filter((template) => !frameworks.some((entry) => entry.isPlatform && entry.name.toLowerCase() === template.name.toLowerCase())), [frameworks]);
  async function install(key: string) {
    setBusy(true);
    try {
      const rows = await services.cqc.installPlatformFramework(key);
      setFrameworks(rows);
      const template = PLATFORM_FRAMEWORKS.find((entry) => entry.key === key);
      setFrameworkId(rows.find((row) => row.isPlatform && row.name === template?.name)?.id ?? frameworkId);
      toast('Framework added.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  function ask(kind: FrameworkConfirmation['kind']) {
    if (!framework) return;
    const copies: Record<FrameworkConfirmation['kind'], Omit<FrameworkConfirmation, 'kind'>> = {
      DELETE: { title: `Delete ${framework.name}?`, message: 'The framework and all its items are removed for good. Nobody has inspected against it yet, so no records are lost.', confirmLabel: 'Delete framework', danger: true },
      ARCHIVE: { title: `Archive ${framework.name}?`, message: 'It can no longer be chosen for new inspections. Inspections already done keep their results. You can restore it later.', confirmLabel: 'Archive', danger: false },
      RESTORE: { title: `Restore ${framework.name}?`, message: 'It can be chosen for new inspections again.', confirmLabel: 'Restore', danger: false },
      RESET: { title: `Reset ${framework.name} to the GrowthPlug Care template?`, message: 'Template items get their original wording back and are published, missing ones are added, and items your organisation added are archived. Inspections already done are not changed.', confirmLabel: 'Reset to template', danger: true },
    };
    setConfirmation({ kind, ...copies[kind] });
  }

  async function confirm() {
    if (!framework || !confirmation) return;
    setBusy(true);
    try {
      if (confirmation.kind === 'DELETE') {
        const rows = await services.cqc.deleteFramework(framework.id);
        setFrameworks(rows);
        setFrameworkId(rows[0]?.id ?? '');
        toast('Framework deleted.');
      } else if (confirmation.kind === 'RESET') {
        const outcome = await services.cqc.resetFramework(framework.id);
        await loadItems(framework);
        refreshCounts();
        toast(`Reset: ${outcome.restored} restored, ${outcome.added} added, ${outcome.archived} archived.`);
      } else {
        setFrameworks(await services.cqc.updateFramework(framework.id, { isActive: confirmation.kind === 'RESTORE' }));
        toast(confirmation.kind === 'RESTORE' ? 'Framework restored.' : 'Framework archived.');
      }
      setConfirmation(null);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const visibleItems = items.filter((item) => (statusFilter === 'ALL' || item.status === statusFilter) && (!domainFilter || item.domain === domainFilter));
  const domainRows = summary.map((row) => ({ key: row.domain, label: CQC_DOMAIN_LABELS[row.domain], count: isStatement ? row.statements : row.kloes }));
  const itemLabel = framework?.itemLabel ?? 'Item';

  return (
    <>
      <PageHeader
        title={FRAMEWORK_PAGE_COPY.title}
        subtitle={FRAMEWORK_PAGE_COPY.subtitle}
        actions={canConfigure ? <button type="button" className="btn primary" onClick={() => setDetailsDialog({ framework: null })}>＋ Add framework</button> : null}
      />
      <div className="stack">
        <div className="row" style={{ gap: '.6rem', flexWrap: 'wrap' }}>
          <Link className="btn small" href="/compliance/cqc/regulations/">Regulations</Link>
          <Link className="btn small" href="/compliance/cqc/engine/">Rating engine</Link>
          {canConfigure ? missingPlatform.map((template) => <button key={template.key} type="button" className="btn small" disabled={busy} onClick={() => install(template.key)}>＋ Add {template.name}</button>) : null}
        </div>

        {frameworks.length ? (
          <div className="card" style={{ maxWidth: 640 }}>
            <SelectField label="Framework" value={frameworkId} onChange={(value) => { setFrameworkId(value); setStatusFilter('ALL'); setDomainFilter(''); }} options={frameworks.map((entry) => ({ value: entry.id, label: `${entry.name}${entry.isActive ? '' : ' (archived)'} · ${entry.itemKind === 'KLOE' ? entry.kloeCount : entry.statementCount} items` }))} />
          </div>
        ) : null}

        {framework ? (
          <>
            <section className="card" aria-labelledby="framework-title">
              <div className="row between" style={{ flexWrap: 'wrap', gap: '.6rem' }}>
                <div>
                  <h2 id="framework-title" style={{ margin: 0, fontSize: '1.1rem' }}>{framework.name}</h2>
                  {framework.description ? <p className="muted" style={{ margin: '.3rem 0 0' }}>{framework.description}</p> : null}
                </div>
                <span className="row" style={{ gap: '.3rem', flexWrap: 'wrap' }}>
                  {framework.isPlatform ? <StatusBadge tone="b">GrowthPlug Care</StatusBadge> : <StatusBadge tone="n">Your own</StatusBadge>}
                  {framework.isActive ? null : <StatusBadge tone="a">Archived</StatusBadge>}
                  <StatusBadge tone="n">Used in {framework.inspectionCount} {framework.inspectionCount === 1 ? 'inspection' : 'inspections'}</StatusBadge>
                </span>
              </div>
              <p className="cell-sub" style={{ margin: '.6rem 0' }}>{framework.isPlatform ? FRAMEWORK_PAGE_COPY.platformNote : !framework.isActive ? FRAMEWORK_PAGE_COPY.archivedNote : framework.inspectionCount ? FRAMEWORK_PAGE_COPY.usedNote : null}</p>
              {canConfigure ? (
                <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap' }}>
                  <button type="button" className="btn small" onClick={() => setDetailsDialog({ framework })}>Edit details</button>
                  <button type="button" className="btn small" onClick={() => setBulkOpen(true)}>Bulk upload</button>
                  {framework.isPlatform ? <button type="button" className="btn small" onClick={() => ask('RESET')}>Reset to template</button> : null}
                  {!framework.isPlatform && framework.isActive ? <button type="button" className="btn small" onClick={() => ask('ARCHIVE')}>Archive</button> : null}
                  {!framework.isPlatform && !framework.isActive ? <button type="button" className="btn small" onClick={() => ask('RESTORE')}>Restore</button> : null}
                  {!framework.isPlatform && framework.inspectionCount === 0 ? <button type="button" className="btn small danger" onClick={() => ask('DELETE')}>Delete</button> : null}
                </div>
              ) : null}
            </section>

            {framework.isSample ? (
              <div className="alert b">
                <span><strong>Sample content.</strong> The wording in this framework is demo content, not the official text. Check it before anyone relies on it.</span>
                {canConfigure ? <button type="button" className="btn small" onClick={() => services.cqc.updateFramework(framework.id, { isSample: false }).then(setFrameworks).catch((error) => toast(messageOf(error), 'error'))}>I have checked the wording</button> : null}
              </div>
            ) : null}

            <section className="card flush" aria-labelledby="summary-title">
              <div style={{ padding: '1rem 1.1rem 0' }}><h2 id="summary-title" style={{ margin: 0, fontSize: '1.05rem' }}>Published items by key question</h2></div>
              <DataTable
                loading={loading}
                rows={[...domainRows, { key: 'total', label: 'Total', count: domainRows.reduce((sum, row) => sum + row.count, 0) }]}
                rowKey={(row) => row.key}
                onRowClick={(row) => setDomainFilter(row.key === 'total' || row.key === domainFilter ? '' : (row.key as CqcDomain))}
                emptyTitle="Nothing published yet"
                columns={[
                  { key: 'domain', header: 'Key question', render: (row) => (row.key === 'total' ? <strong>{row.label}</strong> : row.key === domainFilter ? <strong>{row.label} ✓</strong> : row.label) },
                  { key: 'count', header: 'Items', render: (row) => (row.key === 'total' ? <strong>{row.count}</strong> : row.count) },
                ]}
              />
              <p className="cell-sub" style={{ padding: '0 1.1rem 1rem', margin: 0 }}>Choose a key question to list only its items below; choose it again, or Total, to show all.</p>
            </section>

            <section className="card flush" aria-labelledby="items-title">
              <div className="row between" style={{ padding: '1rem 1.1rem .4rem', flexWrap: 'wrap', gap: '.6rem' }}>
                <h2 id="items-title" style={{ margin: 0, fontSize: '1.05rem' }}>{itemLabel} items{domainFilter ? ` · ${CQC_DOMAIN_LABELS[domainFilter]}` : ''}{domainFilter ? <> <button type="button" className="btn small ghost" onClick={() => setDomainFilter('')}>Show all ✕</button></> : null}</h2>
                {canConfigure ? <button type="button" className="btn small primary" onClick={() => setItemDialog({ existing: null })}>＋ Add {itemLabel.toLowerCase()}</button> : null}
              </div>
              <div style={{ padding: '0 1.1rem' }}>
                <div className="seg" role="group" aria-label="Show items">
                  {FRAMEWORK_ITEM_STATUS_FILTERS.map((entry) => <button key={entry.value} type="button" className={statusFilter === entry.value ? 'on' : ''} aria-pressed={statusFilter === entry.value} onClick={() => setStatusFilter(entry.value)}>{entry.label}</button>)}
                </div>
                {canConfigure && statusFilter === 'ALL' && !domainFilter && items.length > 1 ? <p className="cell-sub" style={{ marginTop: 0 }}>{FRAMEWORK_PAGE_COPY.reorderHint}</p> : null}
              </div>
              <FrameworkItemList items={visibleItems} itemLabel={itemLabel} canConfigure={canConfigure} canReorder={statusFilter === 'ALL' && !domainFilter} onReorder={reorder} onEdit={(item) => setItemDialog({ existing: item })} onStatus={changeStatus} />
            </section>
          </>
        ) : !loading ? <div className="card empty"><strong>No framework yet</strong><p>{canConfigure ? 'Add your own framework, or add one provided by GrowthPlug Care above.' : 'An administrator can add one.'}</p></div> : null}
      </div>

      {framework ? <FrameworkItemDialog open={!!itemDialog} framework={framework} existing={itemDialog?.existing ?? null} regulations={regulations} onClose={() => setItemDialog(null)} onSaved={saved} /> : null}
      {framework ? <FrameworkBulkUploadDialog open={bulkOpen} framework={framework} onClose={() => setBulkOpen(false)} onDone={() => { loadItems(framework).catch(() => undefined); refreshCounts(); }} /> : null}
      <FrameworkDetailsDialog open={!!detailsDialog} framework={detailsDialog?.framework ?? null} onClose={() => setDetailsDialog(null)} onSaved={(rows, selectId) => { setFrameworks(rows); if (selectId) setFrameworkId(selectId); }} />
      <ConfirmDialog open={!!confirmation} title={confirmation?.title ?? ''} message={confirmation?.message ?? ''} confirmLabel={confirmation?.confirmLabel} danger={confirmation?.danger} busy={busy} onConfirm={confirm} onCancel={() => setConfirmation(null)} />
    </>
  );
}

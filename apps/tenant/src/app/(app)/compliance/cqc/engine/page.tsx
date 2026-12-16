'use client';

import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_CQC_RATING_RULES, type CqcMethodologyView, type CqcRatingRules } from '@growthplug-care/shared-types';
import { CheckboxField, DataTable, ModalDialog, PageHeader, SelectField, StatusBadge, StatusFrom, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { CQC_RATING_OPTIONS } from '../../../../../constants/cqc';
import type { StatusBadgeProps } from '@growthplug-care/shared-ui';
import { services } from '../../../../../lib/api';
import { useOrganisationPermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';

const STATUS_TONES: Record<string, { tone: StatusBadgeProps['tone']; label: string }> = { DRAFT: { tone: 'a', label: 'Draft' }, ACTIVE: { tone: 'g', label: 'Active' }, RETIRED: { tone: 'n', label: 'Retired' } };
const METHOD_OPTIONS = [{ value: 'AVERAGE', label: 'Average' }, { value: 'LOWEST', label: 'Lowest' }];
const clone = (rules: CqcRatingRules): CqcRatingRules => JSON.parse(JSON.stringify(rules));

/** Administrators manage the rating engine's rules here. Each change is a new version; earlier versions are kept. */
export default function RatingEnginePage() {
  const canConfigure = useOrganisationPermission('compliance:configure');
  const [active, setActive] = useState<{ version: number; name: string; rules: CqcRatingRules } | null>(null);
  const [versions, setVersions] = useState<CqcMethodologyView[]>([]);
  const [editing, setEditing] = useState<{ id: string | null; name: string; notes: string; rules: CqcRatingRules } | null>(null);
  const [viewing, setViewing] = useState<CqcMethodologyView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => services.cqc.methodologies().then((result) => { setActive(result.active); setVersions(result.versions); }).catch((error) => toast(messageOf(error), 'error')).finally(() => setLoading(false)), []);
  useEffect(() => { void load(); }, [load]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try { await action(); toast(success); setEditing(null); await load(); } catch (error) { toast(messageOf(error), 'error'); } finally { setBusy(false); }
  };
  const save = () => editing && run(() => (editing.id ? services.cqc.updateMethodology(editing.id, { name: editing.name, notes: editing.notes || undefined, rules: editing.rules }) : services.cqc.createMethodology({ name: editing.name, notes: editing.notes || undefined, rules: editing.rules })), 'Saved as a draft. Activate it when you are ready.');
  const setRule = (change: (rules: CqcRatingRules) => void) => setEditing((current) => { if (!current) return current; const next = clone(current.rules); change(next); return { ...current, rules: next }; });
  const number = (value: string) => Number(value.replace(',', '.'));

  if (!canConfigure) return <div className="card empty"><strong>Only administrators can manage the rating engine.</strong></div>;
  return (
    <>
      <PageHeader title="Rating engine" subtitle="How answers become ratings: points for each Yes, No and piece of evidence, and the percentage bands for each rating. A change is saved as a new version, so each rating can say which rules produced it." actions={<button type="button" className="btn primary" onClick={() => setEditing({ id: null, name: `Methodology v${(versions[0]?.version ?? 0) + 1}`, notes: '', rules: clone(active?.rules ?? DEFAULT_CQC_RATING_RULES) })}>＋ New version</button>} />
      <div className="stack">
        <div className="card">
          <div className="row between"><h2 style={{ margin: 0, fontSize: '1.05rem' }}>In force now</h2><StatusBadge tone="g">{active && active.version ? `Version ${active.version}` : 'Built-in defaults'}</StatusBadge></div>
          <p className="muted small-text">{active?.name}</p>
          {active ? <RuleSummary rules={active.rules} /> : null}
        </div>
        <section className="card flush" aria-labelledby="versions-title">
          <div style={{ padding: '1rem 1.1rem 0' }}><h2 id="versions-title" style={{ margin: 0, fontSize: '1.05rem' }}>Version history</h2></div>
          <DataTable
            loading={loading}
            rows={versions}
            rowKey={(row) => row.id}
            emptyTitle="No versions yet"
            emptyHint="Until you activate one, the built-in defaults apply."
            columns={[
              { key: 'v', header: 'Version', render: (row) => <strong>v{row.version}</strong> },
              { key: 'name', header: 'Name', render: (row) => <><div>{row.name}</div>{row.notes ? <div className="cell-sub">{row.notes}</div> : null}</> },
              { key: 'status', header: 'Status', render: (row) => <StatusFrom map={STATUS_TONES} value={row.status} /> },
              { key: 'when', header: 'Created', render: (row) => <>{formatDate(row.createdAt)}{row.activatedAt ? <div className="cell-sub">Active from {formatDate(row.activatedAt)}</div> : null}</> },
              { key: 'actions', header: '', render: (row) => (
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" className="btn small" onClick={() => setViewing(row)}>View rules</button>
                  {row.status === 'DRAFT' ? <><button type="button" className="btn small" onClick={() => setEditing({ id: row.id, name: row.name, notes: row.notes ?? '', rules: clone(row.rules) })}>Edit</button><button type="button" className="btn small primary" disabled={busy} onClick={() => run(() => services.cqc.activateMethodology(row.id), 'Activated. New ratings use these rules.')}>Activate</button></> : <>{row.status === 'RETIRED' ? <button type="button" className="btn small primary" disabled={busy} onClick={() => run(() => services.cqc.revertMethodology(row.id), `Reverted. The rules of version ${row.version} are in force again.`)}>Revert to this version</button> : null}<button type="button" className="btn small" onClick={() => setEditing({ id: null, name: `Methodology v${(versions[0]?.version ?? 0) + 1}`, notes: `Based on v${row.version}`, rules: clone(row.rules) })}>New version from this</button></>}
                </div>
              ) },
            ]}
          />
        </section>
      </div>

      <ModalDialog wide open={!!viewing} title={`Rules in version ${viewing?.version ?? ''}`} onClose={() => setViewing(null)} footer={<button type="button" className="btn" onClick={() => setViewing(null)}>Close</button>}>{viewing ? <RuleSummary rules={viewing.rules} /> : null}</ModalDialog>

      <ModalDialog open={!!editing} wide title={editing?.id ? 'Edit draft' : 'New methodology version'} onClose={() => !busy && setEditing(null)} footer={<><button type="button" className="btn" onClick={() => setEditing(null)} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button></>}>
        {editing ? (
          <>
            <TextField label="Name" value={editing.name} onChange={(value) => setEditing({ ...editing, name: value })} required />
            <TextAreaField label="Notes" value={editing.notes} onChange={(value) => setEditing({ ...editing, notes: value })} rows={2} hint="Why this version exists." />
            <div className="row between"><h3>Points</h3><button type="button" className="btn small" onClick={() => setEditing({ ...editing, rules: clone(DEFAULT_CQC_RATING_RULES) })}>Reset to defaults</button></div>
            <p className="muted small-text" style={{ marginTop: 0 }}>Used for any question that has not been given its own points. Not applicable answers are left out of the score.</p>
            <div className="form-grid">
              <TextField label="Points for Yes" value={String(editing.rules.scoring.defaultYesPoints)} onChange={(value) => setRule((rules) => { rules.scoring.defaultYesPoints = number(value); })} />
              <TextField label="Points for No" value={String(editing.rules.scoring.defaultNoPoints)} onChange={(value) => setRule((rules) => { rules.scoring.defaultNoPoints = number(value); })} />
              <TextField label="Extra points for evidence" value={String(editing.rules.scoring.defaultEvidencePoints)} onChange={(value) => setRule((rules) => { rules.scoring.defaultEvidencePoints = number(value); })} hint="Added when a Yes has evidence attached." />
            </div>
            <h3>Rating bands</h3>
            <p className="muted small-text" style={{ marginTop: 0 }}>An item's points as a percentage of the points it could earn:</p>
            <div className="form-grid">
              <TextField label="Outstanding above (%)" value={String(editing.rules.scoring.outstandingAbovePercent)} onChange={(value) => setRule((rules) => { rules.scoring.outstandingAbovePercent = number(value); })} />
              <TextField label="Good from (%)" value={String(editing.rules.scoring.goodFromPercent)} onChange={(value) => setRule((rules) => { rules.scoring.goodFromPercent = number(value); })} />
              <TextField label="Requires improvement from (%)" value={String(editing.rules.scoring.requiresImprovementFromPercent)} onChange={(value) => setRule((rules) => { rules.scoring.requiresImprovementFromPercent = number(value); })} hint="Below this, Inadequate." />
            </div>
            <div className="checks">
              <CheckboxField label="A Yes needs evidence before the inspection can be submitted" checked={editing.rules.scoring.requireEvidenceForYes} onChange={(checked) => setRule((rules) => { rules.scoring.requireEvidenceForYes = checked; })} />
              <CheckboxField label="People may override a calculated rating, giving a reason" checked={editing.rules.scoring.allowOverride} onChange={(checked) => setRule((rules) => { rules.scoring.allowOverride = checked; })} />
            </div>
            <h3>Key question ratings</h3>
            <p className="muted small-text" style={{ marginTop: 0 }}>Item ratings count from 1 (Inadequate) to 4 (Outstanding). The lowest average that earns each rating for a key question:</p>
            <div className="form-grid">
              <TextField label="Outstanding from" value={String(editing.rules.criteria.outstandingMinScore)} onChange={(value) => setRule((rules) => { rules.criteria.outstandingMinScore = number(value); })} />
              <TextField label="Good from" value={String(editing.rules.criteria.goodMinScore)} onChange={(value) => setRule((rules) => { rules.criteria.goodMinScore = number(value); })} />
              <TextField label="Requires improvement from" value={String(editing.rules.criteria.requiresImprovementMinScore)} onChange={(value) => setRule((rules) => { rules.criteria.requiresImprovementMinScore = number(value); })} />
            </div>
            <h3>Aggregation rules</h3>
            <div className="form-grid">
              <SelectField label="Items in a key question" value={editing.rules.aggregation.domainMethod} onChange={(value) => setRule((rules) => { rules.aggregation.domainMethod = value as 'AVERAGE' | 'LOWEST'; })} options={METHOD_OPTIONS} />
              <SelectField label="Domains into the overall rating" value={editing.rules.aggregation.overallMethod} onChange={(value) => setRule((rules) => { rules.aggregation.overallMethod = value as 'AVERAGE' | 'LOWEST'; })} options={METHOD_OPTIONS} />
            </div>
            <h3>Risk rules</h3>
            <div className="form-grid">
              <SelectField label="A critical concern limits a domain to" value={editing.rules.risk.criticalConcernCap} onChange={(value) => setRule((rules) => { rules.risk.criticalConcernCap = value as never; })} options={CQC_RATING_OPTIONS} />
              <SelectField label="A high-risk concern limits a domain to" value={editing.rules.risk.highConcernCap} onChange={(value) => setRule((rules) => { rules.risk.highConcernCap = value as never; })} options={CQC_RATING_OPTIONS} />
            </div>
            <h3>Override rules</h3>
            <p className="muted small-text" style={{ marginTop: 0 }}>A person must look closely, and say so, before approving when:</p>
            <div className="checks">
              <CheckboxField label="A domain is rated Inadequate" checked={editing.rules.override.manualReviewWhenInadequate} onChange={(checked) => setRule((rules) => { rules.override.manualReviewWhenInadequate = checked; })} />
              <CheckboxField label="A serious concern limited a rating" checked={editing.rules.override.manualReviewWhenCapped} onChange={(checked) => setRule((rules) => { rules.override.manualReviewWhenCapped = checked; })} />
              <CheckboxField label="Someone overrode a calculated rating" checked={editing.rules.override.manualReviewWhenOverridden} onChange={(checked) => setRule((rules) => { rules.override.manualReviewWhenOverridden = checked; })} />
            </div>
          </>
        ) : null}
      </ModalDialog>
    </>
  );
}

function RuleSummary({ rules }: { rules: CqcRatingRules }) {
  const label = (value: string) => value.replace(/_/g, ' ').toLowerCase();
  return (
    <dl className="mapping-list">
      <div><dt>Points</dt><dd>Yes earns {rules.scoring.defaultYesPoints}, No earns {rules.scoring.defaultNoPoints}, and evidence on a Yes adds {rules.scoring.defaultEvidencePoints}. Not applicable is left out.{rules.scoring.requireEvidenceForYes ? ' A Yes needs evidence.' : ''}</dd></div>
      <div><dt>Rating bands</dt><dd>Outstanding above {rules.scoring.outstandingAbovePercent}%, Good from {rules.scoring.goodFromPercent}%, Requires improvement from {rules.scoring.requiresImprovementFromPercent}%; below that, Inadequate.{rules.scoring.allowOverride ? ' A rating can be overridden with a reason.' : ''}</dd></div>
      <div><dt>Key question ratings</dt><dd>Outstanding from an average of {rules.criteria.outstandingMinScore}, Good from {rules.criteria.goodMinScore}, Requires improvement from {rules.criteria.requiresImprovementMinScore}.</dd></div>
      <div><dt>Aggregation</dt><dd>A domain takes the {label(rules.aggregation.domainMethod)} of its responses; the overall rating takes the {label(rules.aggregation.overallMethod)} of the domains.</dd></div>
      <div><dt>Risk rules</dt><dd>A critical concern limits a domain to {label(rules.risk.criticalConcernCap)}; a high-risk concern to {label(rules.risk.highConcernCap)}.</dd></div>
      <div><dt>Override rules</dt><dd>{[rules.override.manualReviewWhenInadequate && 'an Inadequate key question', rules.override.manualReviewWhenCapped && 'a serious concern', rules.override.manualReviewWhenOverridden && 'an overridden rating'].filter(Boolean).join(', ') || 'None'} need a closer look before approval.</dd></div>
    </dl>
  );
}

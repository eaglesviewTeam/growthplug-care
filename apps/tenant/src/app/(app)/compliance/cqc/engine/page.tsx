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
const BELOW_OPTIONS = [{ value: 'INSUFFICIENT_EVIDENCE', label: 'Hold the rating back (insufficient evidence)' }, { value: 'CAP_AT_GOOD', label: 'Cap the rating at Good' }];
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
      <PageHeader title="Rating Engine" subtitle="The rules behind every indicative rating. A change is saved as a new version, so each rating can say which rules produced it." actions={<button type="button" className="btn primary" onClick={() => setEditing({ id: null, name: `Methodology v${(versions[0]?.version ?? 0) + 1}`, notes: '', rules: clone(active?.rules ?? DEFAULT_CQC_RATING_RULES) })}>＋ New version</button>} />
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
                  {row.status === 'DRAFT' ? <><button type="button" className="btn small" onClick={() => setEditing({ id: row.id, name: row.name, notes: row.notes ?? '', rules: clone(row.rules) })}>Edit</button><button type="button" className="btn small primary" disabled={busy} onClick={() => run(() => services.cqc.activateMethodology(row.id), 'Activated. New ratings use these rules.')}>Activate</button></> : <button type="button" className="btn small" onClick={() => setEditing({ id: null, name: `Methodology v${(versions[0]?.version ?? 0) + 1}`, notes: `Based on v${row.version}`, rules: clone(row.rules) })}>New version from this</button>}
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
            <h3>Rating criteria</h3>
            <p className="muted small-text" style={{ marginTop: 0 }}>Scores run from 1 (Inadequate) to 4 (Outstanding). The lowest average score that earns each rating:</p>
            <div className="form-grid">
              <TextField label="Outstanding from" value={String(editing.rules.criteria.outstandingMinScore)} onChange={(value) => setRule((rules) => { rules.criteria.outstandingMinScore = number(value); })} />
              <TextField label="Good from" value={String(editing.rules.criteria.goodMinScore)} onChange={(value) => setRule((rules) => { rules.criteria.goodMinScore = number(value); })} />
              <TextField label="Requires improvement from" value={String(editing.rules.criteria.requiresImprovementMinScore)} onChange={(value) => setRule((rules) => { rules.criteria.requiresImprovementMinScore = number(value); })} />
            </div>
            <h3>Aggregation rules</h3>
            <div className="form-grid">
              <SelectField label="Responses in a domain" value={editing.rules.aggregation.domainMethod} onChange={(value) => setRule((rules) => { rules.aggregation.domainMethod = value as 'AVERAGE' | 'LOWEST'; })} options={METHOD_OPTIONS} />
              <SelectField label="Domains into the overall rating" value={editing.rules.aggregation.overallMethod} onChange={(value) => setRule((rules) => { rules.aggregation.overallMethod = value as 'AVERAGE' | 'LOWEST'; })} options={METHOD_OPTIONS} />
            </div>
            <h3>Risk rules</h3>
            <div className="form-grid">
              <SelectField label="A critical concern limits a domain to" value={editing.rules.risk.criticalConcernCap} onChange={(value) => setRule((rules) => { rules.risk.criticalConcernCap = value as never; })} options={CQC_RATING_OPTIONS} />
              <SelectField label="A high-risk concern limits a domain to" value={editing.rules.risk.highConcernCap} onChange={(value) => setRule((rules) => { rules.risk.highConcernCap = value as never; })} options={CQC_RATING_OPTIONS} />
            </div>
            <h3>Evidence rules</h3>
            <div className="form-grid">
              <TextField label="Minimum evidence coverage (%)" value={String(editing.rules.evidence.minimumCoveragePercent)} onChange={(value) => setRule((rules) => { rules.evidence.minimumCoveragePercent = number(value); })} hint="Share of rated responses with evidence behind them." />
              <SelectField label="Below the minimum" value={editing.rules.evidence.belowMinimum} onChange={(value) => setRule((rules) => { rules.evidence.belowMinimum = value as never; })} options={BELOW_OPTIONS} />
            </div>
            <h3>Override rules</h3>
            <p className="muted small-text" style={{ marginTop: 0 }}>A person must look closely, and say so, before approving when:</p>
            <div className="checks">
              <CheckboxField label="A domain has insufficient evidence" checked={editing.rules.override.manualReviewWhenInsufficient} onChange={(checked) => setRule((rules) => { rules.override.manualReviewWhenInsufficient = checked; })} />
              <CheckboxField label="A domain is rated Inadequate" checked={editing.rules.override.manualReviewWhenInadequate} onChange={(checked) => setRule((rules) => { rules.override.manualReviewWhenInadequate = checked; })} />
              <CheckboxField label="A serious concern limited a rating" checked={editing.rules.override.manualReviewWhenCapped} onChange={(checked) => setRule((rules) => { rules.override.manualReviewWhenCapped = checked; })} />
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
      <div><dt>Rating criteria</dt><dd>Outstanding from {rules.criteria.outstandingMinScore}, Good from {rules.criteria.goodMinScore}, Requires improvement from {rules.criteria.requiresImprovementMinScore}; below that, Inadequate.</dd></div>
      <div><dt>Aggregation</dt><dd>A domain takes the {label(rules.aggregation.domainMethod)} of its responses; the overall rating takes the {label(rules.aggregation.overallMethod)} of the domains.</dd></div>
      <div><dt>Risk rules</dt><dd>A critical concern limits a domain to {label(rules.risk.criticalConcernCap)}; a high-risk concern to {label(rules.risk.highConcernCap)}.</dd></div>
      <div><dt>Evidence rules</dt><dd>At least {rules.evidence.minimumCoveragePercent}% of rated responses need evidence. Below that: {rules.evidence.belowMinimum === 'INSUFFICIENT_EVIDENCE' ? 'no rating is given' : 'the rating is capped at Good'}.</dd></div>
      <div><dt>Override rules</dt><dd>{[rules.override.manualReviewWhenInsufficient && 'insufficient evidence', rules.override.manualReviewWhenInadequate && 'an Inadequate domain', rules.override.manualReviewWhenCapped && 'a serious concern'].filter(Boolean).join(', ') || 'None'} need a closer look before approval.</dd></div>
    </dl>
  );
}

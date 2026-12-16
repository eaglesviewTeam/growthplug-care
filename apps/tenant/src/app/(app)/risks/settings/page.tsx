'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  CONTROL_EFFECTIVENESS_LEVELS,
  DEFAULT_RISK_SCORING_MODEL,
  maxRiskScore,
  riskBandFor,
  validateRiskScoringModel,
  type ControlEffectiveness,
  type RiskScoringModelInput,
  type RiskScoringModelView,
} from '@growthplug-care/shared-types';
import { ConfirmDialog, PageHeader, RISK_LEVEL_TONES, StatusFrom, TextField, toast } from '@growthplug-care/shared-ui';
import { ActionSlaSettings } from '../../../../components/risks/ActionSlaSettings';
import { CONTROL_EFFECTIVENESS_LABELS } from '../../../../constants/risks';
import type { RiskScoringFormState } from '../../../../interfaces/risk.interface';
import { services } from '../../../../lib/api';
import { useOrganisationPermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

const TABS = [
  { value: 'matrix', label: 'Matrix' },
  { value: 'levels', label: 'Risk levels' },
  { value: 'controls', label: 'Controls' },
  { value: 'deadlines', label: 'Action deadlines' },
] as const;
const MIN_LEVELS = 3;
const MAX_LEVELS = 7;

const toForm = (model: RiskScoringModelInput): RiskScoringFormState => ({
  likelihoodLabels: [...model.likelihoodLabels],
  impactLabels: [...model.impactLabels],
  low: String(model.bandThresholds.low),
  medium: String(model.bandThresholds.medium),
  high: String(model.bandThresholds.high),
  reductions: Object.fromEntries(CONTROL_EFFECTIVENESS_LEVELS.map((level) => [level, String(model.controlReductions[level])])) as Record<ControlEffectiveness, string>,
});

const toModel = (form: RiskScoringFormState): RiskScoringModelInput => ({
  likelihoodLabels: form.likelihoodLabels.map((label) => label.trim()),
  impactLabels: form.impactLabels.map((label) => label.trim()),
  bandThresholds: { low: Number(form.low), medium: Number(form.medium), high: Number(form.high) },
  controlReductions: Object.fromEntries(CONTROL_EFFECTIVENESS_LEVELS.map((level) => [level, Number(form.reductions[level])])) as Record<ControlEffectiveness, number>,
});

export default function RiskSettingsPage() {
  const allowed = useOrganisationPermission('risk:configure');
  const [saved, setSaved] = useState<RiskScoringModelView | null>(null);
  const [form, setForm] = useState<RiskScoringFormState>(toForm(DEFAULT_RISK_SCORING_MODEL));
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('matrix');

  useEffect(() => {
    services.risks.scoringModel().then((model) => { setSaved(model); setForm(toForm(model)); }).catch((caught) => setError(messageOf(caught)));
  }, []);

  const model = useMemo(() => toModel(form), [form]);
  const problem = useMemo(() => validateRiskScoringModel(model), [model]);

  const setLabels = (key: 'likelihoodLabels' | 'impactLabels', labels: string[]) => setForm((current) => ({ ...current, [key]: labels }));
  const changeLabel = (key: 'likelihoodLabels' | 'impactLabels', index: number, value: string) => setLabels(key, form[key].map((label, position) => (position === index ? value : label)));

  async function save() {
    setBusy(true);
    try {
      const result = await services.risks.saveScoringModel(model);
      setSaved(result);
      toast('Scoring model saved. Existing scores are unchanged until you re-score them.');
    } catch (caught) {
      toast(messageOf(caught), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function recalculate() {
    setBusy(true);
    try {
      const result = await services.risks.recalculate();
      toast(`${result.changed} of ${result.checked} risks re-scored${result.clamped ? `; ${result.clamped} ratings were brought inside the new matrix` : ''}.`);
    } catch (caught) {
      toast(messageOf(caught), 'error');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  if (!allowed) return <div className="card empty"><strong>You do not have permission to change how risks are scored.</strong><p><Link href="/risks/">Back to risks</Link></p></div>;
  const top = maxRiskScore(model);
  const levelEditor = (title: string, key: 'likelihoodLabels' | 'impactLabels') => (
    <div className="card">
      <h3>{title}</h3>
      <div className="stack" style={{ gap: '.5rem' }}>
        {form[key].map((label, index) => (
          <div key={index} className="row" style={{ flexWrap: 'nowrap' }}>
            <span style={{ width: '1.5rem' }}>{index + 1}</span>
            <div style={{ flex: 1 }}><TextField label={`${title} ${index + 1}`} value={label} onChange={(value) => changeLabel(key, index, value)} maxLength={40} /></div>
            <button type="button" className="btn small" aria-label={`Remove ${title.toLowerCase()} ${index + 1}`} disabled={form[key].length <= MIN_LEVELS} onClick={() => setLabels(key, form[key].filter((_, position) => position !== index))}>✕</button>
          </div>
        ))}
      </div>
      <button type="button" className="btn small" style={{ marginTop: '.6rem' }} disabled={form[key].length >= MAX_LEVELS} onClick={() => setLabels(key, [...form[key], ''])}>＋ Add a level</button>
    </div>
  );

  return (
    <>
      <PageHeader title="Risk scoring" subtitle="The matrix, the level limits and how much good controls take off a score." actions={<Link href="/risks/" className="btn">Back</Link>} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {saved?.isDefault ? <div className="alert b"><span>The standard 5 × 5 matrix is in use. Save changes to use your own.</span></div> : null}
      <div className="seg" role="tablist" aria-label="Settings section">
        {TABS.map((entry) => <button key={entry.value} type="button" role="tab" aria-selected={tab === entry.value} className={tab === entry.value ? 'on' : undefined} onClick={() => setTab(entry.value)}>{entry.label}</button>)}
      </div>
      {tab === 'matrix' ? <div className="grid auto">
        {levelEditor('Likelihood level', 'likelihoodLabels')}
        {levelEditor('Impact level', 'impactLabels')}
      </div> : null}
      {tab === 'levels' ? <div className="card">
        <h3>Risk levels</h3>
        <p className="muted small-text">The highest possible score is {top}. Each limit is the highest score still in that level; anything above the high limit is critical.</p>
        <div className="form-grid">
          <TextField label="Low up to" type="number" value={form.low} onChange={(value) => setForm({ ...form, low: value })} />
          <TextField label="Medium up to" type="number" value={form.medium} onChange={(value) => setForm({ ...form, medium: value })} />
          <TextField label="High up to" type="number" value={form.high} onChange={(value) => setForm({ ...form, high: value })} />
        </div>
        {!problem ? <div className="row small-text">{[1, model.bandThresholds.low, model.bandThresholds.medium, model.bandThresholds.high, top].map((score, index) => <span key={index}>{score} <StatusFrom map={RISK_LEVEL_TONES} value={riskBandFor(score, model.bandThresholds)} /></span>)}</div> : null}
      </div> : null}
      {tab === 'controls' ? <div className="card">
        <h3>What controls take off a score</h3>
        <p className="muted small-text">A share between 0 and 1. For example 0.5 halves the score.</p>
        <div className="form-grid">
          {CONTROL_EFFECTIVENESS_LEVELS.map((level) => (
            <TextField key={level} label={CONTROL_EFFECTIVENESS_LABELS[level]} type="number" value={form.reductions[level]} onChange={(value) => setForm({ ...form, reductions: { ...form.reductions, [level]: value } })} disabled={level === 'NONE'} />
          ))}
        </div>
      </div> : null}
      {tab === 'deadlines' ? <ActionSlaSettings canEdit={allowed} /> : null}
      {tab !== 'deadlines' ? <>
      {problem ? <div className="alert a" role="alert"><span>{problem}</span></div> : null}
      <div className="row">
        <button type="button" className="btn primary" disabled={busy || !!problem} onClick={save}>{busy ? 'Saving…' : 'Save scoring model'}</button>
        <button type="button" className="btn" disabled={busy || !saved} onClick={() => setConfirming(true)}>Re-score existing risks</button>
      </div>
      <p className="muted small-text">Saving does not change any existing risk. Re-scoring applies the saved model to every risk and records it in the history.</p>
      </> : null}
      <ConfirmDialog open={confirming} title="Re-score every risk?" message="Each risk is scored again with the saved model. Ratings that no longer fit a smaller matrix are brought inside it. This is recorded in each risk's history." confirmLabel="Re-score" busy={busy} onConfirm={recalculate} onCancel={() => setConfirming(false)} />
    </>
  );
}

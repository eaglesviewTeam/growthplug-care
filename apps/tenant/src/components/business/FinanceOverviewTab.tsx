'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatPounds, type FinanceFigures, type FinanceOverview } from '@growthplug-care/shared-types';
import { ConfirmDialog, KpiCard, SelectField, StatusFrom, toast } from '@growthplug-care/shared-ui';
import { BUDGET_STATUS_TONES } from '../../constants/business';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { BudgetBar } from './BudgetBar';

function FiguresTable({ title, rows }: { title: string; rows: Array<FinanceFigures & { key: string; label: string }> }) {
  return (
    <div className="table-wrap">
      <table className="responsive-table">
        <caption className="sr-only">{title}</caption>
        <thead><tr><th scope="col">{title}</th><th scope="col">Budget</th><th scope="col">Spent</th><th scope="col">Left</th><th scope="col">Used</th><th scope="col">Year-end forecast</th><th scope="col">Status</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td data-label={title}>{row.label}</td>
              <td data-label="Budget">{formatPounds(row.budget)}</td>
              <td data-label="Spent">{formatPounds(row.actual)}</td>
              <td data-label="Left">{formatPounds(row.variance)}</td>
              <td data-label="Used">{row.percentUsed === null ? '–' : `${row.percentUsed}%`}</td>
              <td data-label="Year-end forecast">{row.forecast === null ? '–' : formatPounds(row.forecast)}</td>
              <td data-label="Status"><StatusFrom map={BUDGET_STATUS_TONES} value={row.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Budget against spend for the year, by heading and by home, with where the year is heading. */
export function FinanceOverviewTab() {
  const homes = useCareHomeStore((state) => state.homes);
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canEdit = usePermission('business:edit');
  const [financialYear, setFinancialYear] = useState('');
  const [careHomeId, setCareHomeId] = useState(careHomeContext);
  const [overview, setOverview] = useState<FinanceOverview | null>(null);
  const [error, setError] = useState('');
  const [asTable, setAsTable] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    services.business.overview({ financialYear: financialYear || undefined, careHomeId: careHomeId || undefined }).then(setOverview).catch((caught) => setError(messageOf(caught)));
  }, [financialYear, careHomeId]);
  useEffect(load, [load]);

  async function refresh() {
    if (!overview) return;
    setBusy(true);
    try {
      const result = await services.business.refreshBudgets({ financialYear: overview.financialYear, careHomeId: careHomeId || undefined });
      toast(`${result.updated} budget line${result.updated === 1 ? '' : 's'} updated, ${result.skipped} left as entered.`);
      setConfirming(false);
      load();
    } catch (caught) {
      toast(messageOf(caught), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (error) return <div className="alert r" role="alert">{error}</div>;
  if (!overview) return <div className="skeleton" style={{ height: 200 }} aria-busy="true" />;
  const years = [overview.currentFinancialYear - 1, overview.currentFinancialYear, overview.currentFinancialYear + 1];
  const { totals } = overview;
  const empty = !overview.byCategory.length;

  return (
    <div className="stack">
      <div className="card">
        <div className="form-grid">
          <SelectField label="Financial year" value={financialYear || String(overview.financialYear)} onChange={setFinancialYear} options={years.map((year) => ({ value: String(year), label: `April ${year} to March ${year + 1}` }))} />
          <SelectField label="Care home" value={careHomeId} onChange={setCareHomeId} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="All the homes I can see" />
        </div>
        <div className="row between" style={{ flexWrap: 'wrap', gap: '.6rem' }}>
          <span className="muted small-text">{overview.yearLabel} · {overview.scopeLabel}</span>
          <div className="row">
            <button type="button" className="btn small" onClick={() => setAsTable(!asTable)}>{asTable ? 'Show as bars' : 'Show as a table'}</button>
            {canEdit ? <button type="button" className="btn small" onClick={() => setConfirming(true)}>Update from deliveries</button> : null}
          </div>
        </div>
      </div>
      {empty ? (
        <div className="card empty"><strong>No budgets have been set for this year.</strong><p>Add them on the Budgets tab and spend will show here.</p></div>
      ) : (
        <>
          <div className="grid kpis">
            <KpiCard label="Budget" value={formatPounds(totals.budget)} detail={overview.yearLabel} />
            <KpiCard label="Spent so far" value={formatPounds(totals.actual)} tone={totals.status === 'OVER' ? 'r' : totals.status === 'WATCH' ? 'a' : 'g'} detail={totals.percentUsed === null ? undefined : `${totals.percentUsed}% of the budget`} />
            <KpiCard label={totals.variance < 0 ? 'Over by' : 'Left to spend'} value={formatPounds(Math.abs(totals.variance))} tone={totals.variance < 0 ? 'r' : undefined} />
            <KpiCard label="Year-end forecast" value={totals.forecast === null ? 'Too early' : formatPounds(totals.forecast)} tone={totals.forecastStatus === 'OVER' ? 'r' : totals.forecastStatus === 'WATCH' ? 'a' : undefined} detail={totals.forecast === null ? 'Needs a month of spending first' : 'if spending carries on at this rate'} />
          </div>
          {asTable ? (
            <>
              <div className="card flush"><FiguresTable title="Budget heading" rows={overview.byCategory.map((row) => ({ ...row, key: row.category, label: row.category }))} /></div>
              <div className="card flush"><FiguresTable title="Care home" rows={overview.byHome.map((row) => ({ ...row, key: row.careHomeId ?? 'organisation', label: row.careHomeName }))} /></div>
            </>
          ) : (
            <div className="grid auto">
              <div className="card">
                <h3 style={{ marginTop: 0 }}>By budget heading</h3>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0 }} className="stack">
                  {overview.byCategory.map((row) => <BudgetBar key={row.category} label={row.category} budget={row.budget} actual={row.actual} status={row.status} percentUsed={row.percentUsed} forecast={row.forecast} />)}
                </ul>
              </div>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>By care home</h3>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0 }} className="stack">
                  {overview.byHome.map((row) => <BudgetBar key={row.careHomeId ?? 'organisation'} label={row.careHomeName} budget={row.budget} actual={row.actual} status={row.status} percentUsed={row.percentUsed} forecast={row.forecast} />)}
                </ul>
              </div>
            </div>
          )}
          <p className="muted small-text">Goods received against purchase orders this year come to {formatPounds(overview.receivedSpend)}. The “spent” figures above are what has been entered or updated on each budget line.</p>
        </>
      )}
      <ConfirmDialog
        open={confirming}
        title="Update spend from deliveries?"
        message="This replaces the spent figure on each budget line that has received orders in its heading with the value of goods delivered. Lines with no deliveries keep what was entered. Organisation-wide lines add up every home."
        confirmLabel="Update"
        busy={busy}
        onConfirm={refresh}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

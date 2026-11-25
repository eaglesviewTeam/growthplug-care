'use client';

import { useEffect, useState } from 'react';
import { formatPounds, type ProcurementSpend } from '@growthplug-care/shared-types';
import { KpiCard, SelectField, TextField } from '@growthplug-care/shared-ui';
import { BUDGET_CATEGORY_OPTIONS } from '../../constants/procurement';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

const monthLabel = (month: string) => new Date(`${month}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

/** A list of totals with a bar beside each. The amounts are always written out, so the bars are a help, not the only way to read it. */
function Breakdown({ title, rows }: { title: string; rows: Array<{ key: string; label: string; total: number }> }) {
  const largest = Math.max(1, ...rows.map((row) => row.total));
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>{title}</h3>
      {!rows.length ? <p className="muted" style={{ margin: 0 }}>Nothing received in this period.</p> : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }} className="stack">
          {rows.map((row) => (
            <li key={row.key}>
              <div className="row between"><span>{row.label}</span><strong>{formatPounds(row.total)}</strong></div>
              <div className="bar" role="presentation"><i style={{ width: `${Math.max(2, (row.total / largest) * 100)}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** What has actually been received against purchase orders, by home, heading, supplier and month. */
export function SpendTab() {
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const homes = useCareHomeStore((state) => state.homes);
  const [filters, setFilters] = useState({ careHomeId: careHomeContext, category: '', from: '', to: '' });
  const [spend, setSpend] = useState<ProcurementSpend | null>(null);
  const [error, setError] = useState('');
  const set = (key: keyof typeof filters) => (value: string) => setFilters((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    setError('');
    services.procurement.spend(filters).then(setSpend).catch((caught) => setError(messageOf(caught)));
  }, [filters]);

  return (
    <div className="stack">
      <div className="card">
        <div className="form-grid">
          <SelectField label="Care home" value={filters.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="All my homes" />
          <SelectField label="Budget heading" value={filters.category} onChange={set('category')} options={BUDGET_CATEGORY_OPTIONS} placeholder="All headings" />
        </div>
        <div className="form-grid">
          <TextField label="From" type="date" value={filters.from} onChange={set('from')} hint="Leave empty for the last 12 months." />
          <TextField label="To" type="date" value={filters.to} onChange={set('to')} />
        </div>
      </div>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {spend ? (
        <>
          <div className="grid kpis"><KpiCard label="Received so far" value={formatPounds(spend.totalSpend)} detail="Goods that have arrived, at the order price" /></div>
          <div className="grid auto">
            <Breakdown title="By month" rows={spend.byMonth.map((row) => ({ key: row.month, label: monthLabel(row.month), total: row.total }))} />
            <Breakdown title="By budget heading" rows={spend.byCategory.map((row) => ({ key: row.category, label: row.category, total: row.total }))} />
            <Breakdown title="By supplier" rows={spend.bySupplier.map((row) => ({ key: row.supplierId, label: row.supplierName, total: row.total }))} />
            <Breakdown title="By care home" rows={spend.byHome.map((row) => ({ key: row.careHomeId, label: row.careHomeName, total: row.total }))} />
          </div>
        </>
      ) : <div className="skeleton" style={{ height: 160 }} aria-busy="true" />}
    </div>
  );
}

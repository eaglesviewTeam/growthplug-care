'use client';

import type { ReportDefinitionView } from '@growthplug-care/shared-types';
import { SelectField, TextField } from '@growthplug-care/shared-ui';
import { REPORT_FILTER_FALLBACK_LABELS } from '../../constants/reports';
import type { ReportFilterOptions, ReportFilterValues } from '../../interfaces/report.interface';

interface ReportFilterBarProps {
  definition: ReportDefinitionView;
  values: ReportFilterValues;
  options: ReportFilterOptions;
  onChange: (values: ReportFilterValues) => void;
}

const humanStatus = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ');

/** Shows only the filters the chosen report understands. */
export function ReportFilterBar({ definition, values, options, onChange }: ReportFilterBarProps) {
  const supports = (key: (typeof definition.filters)[number]) => definition.filters.includes(key);
  const set = (key: keyof ReportFilterValues) => (value: string) => onChange({ ...values, [key]: value });
  const active = Object.values(values).some(Boolean);
  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '.75rem' }}>
        {supports('regionId') && options.regions.length ? <SelectField label="Region" value={values.regionId ?? ''} onChange={set('regionId')} options={options.regions} placeholder="All regions" /> : null}
        {supports('careHomeId') ? <SelectField label="Care home" value={values.careHomeId ?? ''} onChange={set('careHomeId')} options={options.homes} placeholder="All care homes" /> : null}
        {supports('category') && options.categories.length ? <SelectField label={definition.categoryLabel ?? REPORT_FILTER_FALLBACK_LABELS.category} value={values.category ?? ''} onChange={set('category')} options={options.categories.map((name) => ({ value: name, label: name }))} placeholder="All" /> : null}
        {supports('status') && definition.statusOptions.length ? <SelectField label={definition.statusLabel ?? REPORT_FILTER_FALLBACK_LABELS.status} value={values.status ?? ''} onChange={set('status')} options={definition.statusOptions.map((name) => ({ value: name, label: humanStatus(name) }))} placeholder="All" /> : null}
        {supports('ownerId') && options.owners.length ? <SelectField label={definition.ownerLabel ?? REPORT_FILTER_FALLBACK_LABELS.ownerId} value={values.ownerId ?? ''} onChange={set('ownerId')} options={options.owners} placeholder="Anyone" /> : null}
        {supports('startDate') ? <TextField label="From" type="date" value={values.startDate ?? ''} onChange={set('startDate')} hint={definition.dateBasis ? `Applies to the ${definition.dateBasis}.` : undefined} /> : null}
        {supports('endDate') ? <TextField label="To" type="date" value={values.endDate ?? ''} onChange={set('endDate')} /> : null}
      </div>
      {active ? <div style={{ marginTop: '.75rem' }}><button type="button" className="btn small" onClick={() => onChange({})}>Clear filters</button></div> : null}
    </div>
  );
}

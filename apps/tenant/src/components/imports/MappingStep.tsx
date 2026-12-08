'use client';

import { useEffect, useState } from 'react';
import type { ImportEntityView } from '@growthplug-care/shared-types';
import { toast, Select } from '@growthplug-care/shared-ui';
import type { ImportStepProps } from '../../interfaces/import.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** Step 2: pair each thing the system needs with a column from the file, then check the file. */
export function MappingStep({ batch, onChanged }: ImportStepProps) {
  const [definition, setDefinition] = useState<ImportEntityView | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>(batch.mapping);
  const [busy, setBusy] = useState(false);
  const missing = definition?.columns.filter((column) => column.required && !mapping[column.key]) ?? [];

  useEffect(() => {
    services.imports.entities().then((all) => setDefinition(all.find((entry) => entry.entity === batch.entity) ?? null)).catch((failure) => toast(messageOf(failure), 'error'));
  }, [batch.entity]);

  async function saveAndCheck() {
    setBusy(true);
    try {
      await services.imports.saveMapping(batch.id, mapping);
      onChanged(await services.imports.validate(batch.id));
      toast('The file has been checked.');
    } catch (failure) {
      toast(messageOf(failure), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!definition) return <div className="skeleton" style={{ height: 120 }} aria-busy="true" />;
  return (
    <div className="card stack">
      <h2>Match the columns</h2>
      <p className="hint">We matched what we could. For each item on the left, choose the column in your file that holds it. Items marked * are needed.</p>
      <div className="form-grid">
        {definition.columns.map((column) => {
          const id = `map-${column.key}`;
          return (
            <div className="field" key={column.key}>
              <label htmlFor={id}>{column.label}{column.required ? ' *' : ''}</label>
              <Select id={id} value={mapping[column.key] ?? ''} disabled={!batch.permissions.canMap} onChange={(event) => setMapping((current) => ({ ...current, [column.key]: event.target.value }))}>
                <option value="">{column.required ? 'Choose a column…' : 'Not in my file'}</option>
                {batch.sourceColumns.map((header) => <option key={header} value={header}>{header}</option>)}
              </Select>
              {column.description ? <span className="hint">{column.description}</span> : null}
            </div>
          );
        })}
      </div>
      {missing.length ? <p className="error" role="alert">Still to match: {missing.map((column) => column.label).join(', ')}.</p> : null}
      {batch.permissions.canMap ? <div className="row-actions"><button type="button" className="btn primary" disabled={busy || missing.length > 0} onClick={saveAndCheck}>{busy ? 'Checking…' : 'Save and check the file'}</button></div> : null}
    </div>
  );
}

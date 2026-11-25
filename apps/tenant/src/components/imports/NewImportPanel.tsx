'use client';

import { useEffect, useRef, useState } from 'react';
import type { ImportEntityView, ImportFileInspection } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_IMPORT_FILES } from '../../constants/imports';
import { downloadImportTemplate } from '../../lib/import-download';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface NewImportPanelProps {
  onClose: () => void;
  onCreated: (batchId: string) => void;
}

/** Step 1: say what is being imported, get the template, and upload the filled-in CSV or Excel file. */
export function NewImportPanel({ onClose, onCreated }: NewImportPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [entities, setEntities] = useState<ImportEntityView[]>([]);
  const [entity, setEntity] = useState('');
  const [expectedTotal, setExpectedTotal] = useState('');
  const [inspection, setInspection] = useState<ImportFileInspection | null>(null);
  const [sheet, setSheet] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const chosen = entities.find((entry) => entry.entity === entity);

  useEffect(() => {
    services.imports.entities().then(setEntities).catch((failure) => setError(messageOf(failure)));
  }, []);

  /** Reads the chosen file (nothing is stored yet) so a worksheet can be picked and the headings seen. */
  async function inspect(file: File | undefined, sheetName?: string) {
    setInspection(null);
    if (!file) return;
    setError('');
    const form = new FormData();
    form.append('file', file);
    if (sheetName) form.append('sheet', sheetName);
    try {
      const result = await services.imports.inspect(form);
      setInspection(result);
      setSheet(result.sheetName ?? '');
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  async function upload() {
    const file = fileInput.current?.files?.[0];
    if (!entity) return setError('Choose what you are importing.');
    if (!file) return setError('Choose the CSV or Excel file to upload.');
    setError('');
    const form = new FormData();
    form.append('entity', entity);
    if (expectedTotal.trim()) form.append('expectedTotal', expectedTotal.trim());
    if (sheet && inspection?.sheetNames) form.append('sheet', sheet);
    form.append('file', file);
    setBusy(true);
    try {
      const batch = await services.imports.create(form);
      toast('File uploaded. Now match the columns.');
      onCreated(batch.id);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  const download = (withExample: boolean, format: 'csv' | 'xlsx') => {
    if (!chosen) return;
    downloadImportTemplate(chosen.entity, `${chosen.entity.toLowerCase()}-${withExample ? 'example' : 'template'}.${format}`, withExample, format).catch((failure) => toast(messageOf(failure), 'error'));
  };

  return (
    <SideSlider
      title="Start an import"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={upload} disabled={busy}>{busy ? 'Uploading…' : 'Upload file'}</button></>}
    >
      <SelectField label="What are you importing?" value={entity} onChange={setEntity} placeholder="Choose…" required options={entities.map((entry) => ({ value: entry.entity, label: entry.label }))} />
      {chosen ? (
        <div className="stack">
          <p className="hint">{chosen.description}</p>
          {chosen.prerequisites.length ? <p className="hint">Import these first if they are not in the system yet: {chosen.prerequisites.map((name) => entities.find((entry) => entry.entity === name)?.label ?? name).join(', ')}.</p> : null}
          <div className="row-actions">
            <button type="button" className="btn" onClick={() => download(false, 'xlsx')}>Excel template</button>
            <button type="button" className="btn" onClick={() => download(true, 'xlsx')}>Excel with an example row</button>
            <button type="button" className="btn" onClick={() => download(false, 'csv')}>CSV template</button>
          </div>
          <p className="hint">The Excel template has an Instructions sheet that explains every column. Keep the headings as they are.</p>
          <details>
            <summary>What each column means</summary>
            <ul>
              {chosen.columns.map((column) => <li key={column.key}><strong>{column.label}{column.required ? ' *' : ''}</strong>{column.description ? `: ${column.description}` : ''}</li>)}
            </ul>
          </details>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="import-file">CSV or Excel file *</label>
        <input id="import-file" ref={fileInput} type="file" accept={ACCEPTED_IMPORT_FILES} onChange={(event) => inspect(event.target.files?.[0])} />
        <span className="hint">A CSV file or an Excel workbook (.xlsx, no macros, no password). Up to 5,000 records and 5 MB. Format phone numbers and codes with leading zeros as Text in Excel.</span>
      </div>
      {inspection?.sheetNames && inspection.sheetNames.length > 1 ? (
        <SelectField
          label="Which sheet holds the records?"
          value={sheet}
          onChange={(value) => { setSheet(value); inspect(fileInput.current?.files?.[0], value); }}
          options={inspection.sheetNames.map((name) => ({ value: name, label: name }))}
          hint="We chose the first sheet that has records. Change it if that is not the right one."
        />
      ) : null}
      {inspection ? (
        <div className="stack" role="status">
          <p className="hint">Found {inspection.rowCount} {inspection.rowCount === 1 ? 'record' : 'records'}{inspection.sheetName ? ` on the sheet "${inspection.sheetName}"` : ''}. Columns: {inspection.columns.join(', ') || 'none'}.</p>
        </div>
      ) : null}
      <TextField label="How many records does the client expect?" type="number" value={expectedTotal} onChange={setExpectedTotal} hint="Optional. Used at the end to check nothing went missing." />
      {error ? <p className="error" role="alert">{error}</p> : null}
    </SideSlider>
  );
}

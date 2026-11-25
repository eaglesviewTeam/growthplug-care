'use client';

import { useEffect, useRef, useState } from 'react';
import type { ImportEntityView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_IMPORT_FILES } from '../../constants/imports';
import { downloadImportTemplate } from '../../lib/import-download';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface NewImportPanelProps {
  onClose: () => void;
  onCreated: (batchId: string) => void;
}

/** Step 1: say what is being imported, get the template, and upload the filled-in file. */
export function NewImportPanel({ onClose, onCreated }: NewImportPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [entities, setEntities] = useState<ImportEntityView[]>([]);
  const [entity, setEntity] = useState('');
  const [expectedTotal, setExpectedTotal] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const chosen = entities.find((entry) => entry.entity === entity);

  useEffect(() => {
    services.imports.entities().then(setEntities).catch((failure) => setError(messageOf(failure)));
  }, []);

  async function upload() {
    const file = fileInput.current?.files?.[0];
    if (!entity) return setError('Choose what you are importing.');
    if (!file) return setError('Choose the CSV file to upload.');
    setError('');
    const form = new FormData();
    form.append('entity', entity);
    if (expectedTotal.trim()) form.append('expectedTotal', expectedTotal.trim());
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
            <button type="button" className="btn" onClick={() => downloadImportTemplate(chosen.entity, `${chosen.entity.toLowerCase()}-template.csv`, false).catch((failure) => toast(messageOf(failure), 'error'))}>Download blank template</button>
            <button type="button" className="btn" onClick={() => downloadImportTemplate(chosen.entity, `${chosen.entity.toLowerCase()}-example.csv`, true).catch((failure) => toast(messageOf(failure), 'error'))}>Download with an example row</button>
          </div>
          <details>
            <summary>What each column means</summary>
            <ul>
              {chosen.columns.map((column) => <li key={column.key}><strong>{column.label}{column.required ? ' *' : ''}</strong>{column.description ? `: ${column.description}` : ''}</li>)}
            </ul>
          </details>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="import-file">CSV file *</label>
        <input id="import-file" ref={fileInput} type="file" accept={ACCEPTED_IMPORT_FILES} onChange={(event) => setFileName(event.target.files?.[0]?.name ?? '')} />
        <span className="hint">Save your spreadsheet as CSV (comma separated). Up to 5,000 records and 5 MB.{fileName ? ` Chosen: ${fileName}` : ''}</span>
      </div>
      <TextField label="How many records does the client expect?" type="number" value={expectedTotal} onChange={setExpectedTotal} hint="Optional. Used at the end to check nothing went missing." />
      {error ? <p className="error" role="alert">{error}</p> : null}
    </SideSlider>
  );
}

'use client';

import { useEffect, useMemo, useState } from 'react';
import type { FrameworkBulkResult } from '@growthplug-care/shared-types';
import { CheckboxField, ModalDialog, TextAreaField, toast } from '@growthplug-care/shared-ui';
import { FRAMEWORK_BULK_COLUMNS } from '../../constants/frameworks';
import type { FrameworkBulkUploadDialogProps } from '../../interfaces/framework.interface';
import { services } from '../../lib/api';
import { downloadText } from '../../lib/download';
import { frameworkSheetTemplate, parseFrameworkSheet } from '../../lib/framework-lines';
import { messageOf } from '../../lib/validation';

const MAX_FILE_BYTES = 2 * 1024 * 1024;

/** Adds many items at once from a CSV file or rows pasted from a spreadsheet. */
export function FrameworkBulkUploadDialog({ open, framework, onClose, onDone }: FrameworkBulkUploadDialogProps) {
  const [text, setText] = useState('');
  const [updateExisting, setUpdateExisting] = useState(true);
  const [publish, setPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<FrameworkBulkResult | null>(null);
  const parsed = useMemo(() => (text.trim() ? parseFrameworkSheet(text) : null), [text]);

  useEffect(() => { if (open) { setText(''); setResult(null); } }, [open]);

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) { toast('That file is larger than 2 MB. Split it into smaller files.', 'error'); return; }
    setText(await file.text());
  }

  async function upload() {
    if (!parsed?.rows.length) return;
    setBusy(true);
    try {
      const outcome = await services.cqc.bulkUploadFramework(framework.id, { rows: parsed.rows, updateExisting, publish });
      setResult(outcome);
      toast(`${outcome.created} added, ${outcome.updated} updated.`);
      onDone();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const problems = [...(parsed?.problems ?? []), ...(result?.skipped ?? [])];
  return (
    <ModalDialog
      wide
      open={open}
      title={`Bulk upload to ${framework.name}`}
      onClose={() => !busy && onClose()}
      footer={result
        ? <button type="button" className="btn primary" onClick={onClose}>Done</button>
        : <><button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={upload} disabled={busy || !parsed?.rows.length}>{busy ? 'Uploading…' : `Upload ${parsed?.rows.length ?? 0} ${parsed?.rows.length === 1 ? 'row' : 'rows'}`}</button></>}
    >
      {result ? (
        <div className="alert g"><span><strong>Upload finished.</strong> {result.created} added, {result.updated} updated, {result.skipped.length} skipped.</span></div>
      ) : (
        <>
          <p style={{ marginTop: 0 }}>Upload a CSV file, or paste rows copied from a spreadsheet. The first row must be the column names below; the order does not matter.</p>
          <ul className="plain-list">
            {FRAMEWORK_BULK_COLUMNS.map((column) => <li key={column.key}><strong>{column.header}</strong>{column.required ? ' (required)' : ''}: {column.hint}</li>)}
          </ul>
          <div className="row" style={{ flexWrap: 'wrap', gap: '.5rem', marginBottom: '.8rem' }}>
            <button type="button" className="btn small" onClick={() => downloadText(frameworkSheetTemplate(), 'framework-template.csv')}>Download a starter sheet</button>
            <label className="btn small" style={{ cursor: 'pointer' }}>
              Choose a CSV file
              <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" style={{ display: 'none' }} onChange={(event) => { readFile(event.target.files?.[0]).catch((error) => toast(messageOf(error), 'error')); event.target.value = ''; }} />
            </label>
          </div>
          <TextAreaField label="Rows" value={text} onChange={setText} rows={8} hint={parsed ? `${parsed.rows.length} ready to upload.` : 'Paste here, or choose a file above.'} />
          <CheckboxField label="Update items whose reference already exists" checked={updateExisting} onChange={setUpdateExisting} />
          <CheckboxField label="Publish them straight away (otherwise they are added as drafts)" checked={publish} onChange={setPublish} />
        </>
      )}
      {problems.length ? (
        <div className="alert a" style={{ marginTop: '.8rem' }}>
          <div>
            <strong>{problems.length === 1 ? 'One row was not used' : `${problems.length} rows were not used`}</strong>
            <ul className="plain-list" style={{ margin: '.3rem 0 0' }}>{problems.map((problem) => <li key={`${problem.row}-${problem.reason}`}>Row {problem.row}: {problem.reason}</li>)}</ul>
          </div>
        </div>
      ) : null}
    </ModalDialog>
  );
}

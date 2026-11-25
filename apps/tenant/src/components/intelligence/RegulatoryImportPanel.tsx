'use client';

import { useState } from 'react';
import type { RegulatoryImportResult } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, toast } from '@growthplug-care/shared-ui';
import { IMPORT_SAMPLE_CSV } from '../../constants/intelligence';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface RegulatoryImportPanelProps {
  onClose: () => void;
  onImported: () => void;
}

/** Paste several updates at once as CSV (with a header row) or as a JSON list. Bad rows are listed by number. */
export function RegulatoryImportPanel({ onClose, onImported }: RegulatoryImportPanelProps) {
  const [format, setFormat] = useState<'json' | 'csv'>('csv');
  const [content, setContent] = useState('');
  const [result, setResult] = useState<RegulatoryImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const outcome = await services.intelligence.regulatory.import(format, content);
      setResult(outcome);
      if (outcome.created) { toast(`${outcome.created} update${outcome.created === 1 ? '' : 's'} added.`); onImported(); }
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Import updates"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Close</button><button type="button" className="btn primary" onClick={run} disabled={busy || content.trim().length < 2}>{busy ? 'Importing…' : 'Import'}</button></>}
    >
      <SelectField label="Format" value={format} onChange={(value) => setFormat(value as 'json' | 'csv')} options={[{ value: 'csv', label: 'CSV with a header row' }, { value: 'json', label: 'JSON list' }]} />
      <TextAreaField label="Paste here" value={content} onChange={setContent} rows={10} hint="Needed: title, source and summary. Optional: published, effective date, url, body." />
      {format === 'csv' ? <button type="button" className="btn small" onClick={() => setContent(IMPORT_SAMPLE_CSV)}>Fill in an example</button> : null}
      {result ? (
        <div className={`alert ${result.errors.length ? 'a' : 'g'}`} role="status" style={{ marginTop: '1rem' }}>
          <strong>{result.created} added, {result.skipped} skipped as already present, {result.errors.length} with problems.</strong>
          {result.errors.length ? <ul>{result.errors.slice(0, 20).map((error) => <li key={`${error.row}-${error.message}`}>{error.message}</li>)}</ul> : null}
        </div>
      ) : null}
    </SideSlider>
  );
}

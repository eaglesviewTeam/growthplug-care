'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ImportAttachResult, ImportAttachmentStatus } from '@growthplug-care/shared-types';
import { toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_DOCUMENT_FILES, MAX_ATTACH_FILES } from '../../constants/imports';
import type { ImportStepProps } from '../../interfaces/import.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** After documents are imported: add their files in bulk. Each file goes to the document whose File name column matches it. */
export function AttachFilesPanel({ batch }: ImportStepProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<ImportAttachmentStatus | null>(null);
  const [result, setResult] = useState<ImportAttachResult | null>(null);
  const [chosen, setChosen] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    services.imports.attachmentStatus(batch.id).then(setStatus).catch((failure) => toast(messageOf(failure), 'error'));
  }, [batch.id]);
  useEffect(load, [load]);

  async function attach() {
    const files = Array.from(fileInput.current?.files ?? []);
    if (!files.length) return toast('Choose the files first.', 'error');
    if (files.length > MAX_ATTACH_FILES) return toast(`Choose up to ${MAX_ATTACH_FILES} files at a time.`, 'error');
    const form = new FormData();
    for (const file of files) form.append('files', file);
    setBusy(true);
    try {
      setResult(await services.imports.attachFiles(batch.id, form));
      if (fileInput.current) fileInput.current.value = '';
      setChosen(0);
      load();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!status) return <div className="skeleton" style={{ height: 80 }} aria-busy="true" />;
  return (
    <div className="card stack">
      <h2>Attach the document files</h2>
      <p>{status.withFile} of {status.documentsTotal} documents have a file. {status.documentsTotal - status.withFile} still need one.</p>
      {status.withoutFileName ? <p className="hint">{status.withoutFileName} imported {status.withoutFileName === 1 ? 'document has' : 'documents have'} no file name, so {status.withoutFileName === 1 ? 'its' : 'their'} file must be added from the document page.</p> : null}
      {batch.permissions.canAttachFiles && status.documentsTotal > status.withFile ? (
        <div className="stack">
          <div className="field">
            <label htmlFor="attach-files">Files to attach</label>
            <input id="attach-files" ref={fileInput} type="file" multiple accept={ACCEPTED_DOCUMENT_FILES} onChange={(event) => setChosen(event.target.files?.length ?? 0)} />
            <span className="hint">Each file is matched to a document by its file name, ignoring capital letters. Up to {MAX_ATTACH_FILES} at a time. A document that already has a file is never changed.</span>
          </div>
          <div className="row-actions"><button type="button" className="btn primary" disabled={busy || chosen === 0} onClick={attach}>{busy ? 'Attaching…' : `Attach ${chosen || ''} ${chosen === 1 ? 'file' : 'files'}`.replace('  ', ' ')}</button></div>
        </div>
      ) : null}
      {result ? (
        <div className="stack" aria-live="polite">
          <p><strong>{result.matched.length}</strong> attached. {result.stillAwaitingFile} documents still need a file.</p>
          {result.unmatchedFiles.length ? <div role="alert"><strong>No document names these files:</strong><ul className="plain error">{result.unmatchedFiles.map((name) => <li key={name}>{name}</li>)}</ul></div> : null}
          {result.rejectedFiles.length ? <div role="alert"><strong>These could not be used:</strong><ul className="plain error">{result.rejectedFiles.map((item) => <li key={item.fileName}>{item.fileName}: {item.reason}</li>)}</ul></div> : null}
          {result.alreadyHadFile.length ? <div><strong>Already had a file, so left alone:</strong><ul className="plain">{result.alreadyHadFile.map((item) => <li key={`${item.fileName}-${item.documentReference}`}>{item.documentReference}: {item.fileName}</li>)}</ul></div> : null}
        </div>
      ) : null}
      {status.awaitingFile.length ? (
        <details>
          <summary>Documents still waiting for a file ({status.awaitingFile.length})</summary>
          <ul className="plain">{status.awaitingFile.map((item) => <li key={item.documentId}>{item.reference} {item.title}{item.fileName ? ` — expects "${item.fileName}"` : ' — no file name'}</li>)}</ul>
        </details>
      ) : null}
    </div>
  );
}

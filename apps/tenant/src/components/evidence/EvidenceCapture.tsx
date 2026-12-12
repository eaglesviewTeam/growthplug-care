'use client';

import { useRef, useState } from 'react';
import { formatFileSize } from '@growthplug-care/shared-ui';
import { EVIDENCE_FILE_TYPES, PHOTO_FILE_TYPES } from '../../constants/evidence-capture';
import type { EvidenceCaptureProps } from '../../interfaces/evidence-capture.interface';
import { stageEvidence } from '../../lib/evidence-capture';

/**
 * Lets a person take a photo or choose a file. Each item is stamped with the time and, for a photo taken now, the place,
 * and is held until the record it supports has been saved.
 */
export function EvidenceCapture({ label = 'Evidence', items, onChange, photoOnly, single, disabled }: EvidenceCaptureProps) {
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function add(files: FileList | null, fromCamera: boolean) {
    if (!files?.length) return;
    setBusy(true);
    const staged = await Promise.all(Array.from(files).map((file) => stageEvidence(file, fromCamera)));
    onChange(single ? staged.slice(0, 1) : [...items, ...staged]);
    setBusy(false);
    if (camera.current) camera.current.value = '';
    if (picker.current) picker.current.value = '';
  }

  return (
    <div className="evidence-capture">
      <div className="field-label">{label}<span className="muted small-text"> (optional)</span></div>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo" onChange={(event) => void add(event.target.files, true)} />
      <input ref={picker} type="file" accept={photoOnly ? PHOTO_FILE_TYPES : EVIDENCE_FILE_TYPES} multiple={!single} hidden aria-label="Upload a file" onChange={(event) => void add(event.target.files, false)} />
      <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
        <button type="button" className="btn small" disabled={disabled || busy} onClick={() => camera.current?.click()}>Take a photo</button>
        <button type="button" className="btn small" disabled={disabled || busy} onClick={() => picker.current?.click()}>{photoOnly ? 'Choose a picture' : 'Upload a file'}</button>
      </div>
      {busy ? <p className="muted small-text">Getting the time and place…</p> : null}
      {items.length ? (
        <ul className="timeline">
          {items.map((item) => (
            <li key={item.key}>
              <div className="grow">
                <strong>{item.file.name}</strong>
                <div className="cell-sub">
                  {formatFileSize(item.file.size)} · {new Date(item.capturedAt).toLocaleString('en-GB')}
                  {item.fromCamera ? (item.latitude !== null ? ' · location recorded' : ' · no location available') : ''}
                </div>
              </div>
              <button type="button" className="btn small" onClick={() => onChange(items.filter((entry) => entry.key !== item.key))}>Remove</button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

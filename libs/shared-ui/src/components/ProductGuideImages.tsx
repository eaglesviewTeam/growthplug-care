'use client';

import { useEffect, useRef, useState } from 'react';
import type { ProductGuideImageView } from '@growthplug-care/shared-types';
import type { ProductGuideEditorActions } from '../interfaces/ui.interface';

function GuideImage({ image, loadImage }: { image: ProductGuideImageView; loadImage: (id: string) => Promise<Blob> }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let revoked = false;
    let objectUrl: string | null = null;
    setFailed(false);
    loadImage(image.id)
      .then((blob) => { if (revoked) return; objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); })
      .catch(() => { if (!revoked) setFailed(true); });
    return () => { revoked = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [image.id, loadImage]);
  if (failed) return <div className="pg-shot-missing" role="img" aria-label={image.caption || 'Screenshot'}>This screenshot could not be loaded.</div>;
  if (!url) return <div className="skeleton pg-shot-loading" aria-hidden="true" />;
  return <img src={url} alt={image.caption || 'Screenshot'} loading="lazy" />;
}

interface ProductGuideImagesProps {
  guideKey: string;
  sectionId: string;
  images: ProductGuideImageView[];
  loadImage?: (id: string) => Promise<Blob>;
  editor?: ProductGuideEditorActions;
  editing: boolean;
  onAdded: (image: ProductGuideImageView) => void;
  onChanged: (image: ProductGuideImageView) => void;
  onRemoved: (id: string) => void;
}

/** A section's screenshots. While a platform admin is editing, each one can be captioned, moved or removed and new ones added. */
export function ProductGuideImages({ guideKey, sectionId, images, loadImage, editor, editing, onAdded, onChanged, onRemoved }: ProductGuideImagesProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  if (!loadImage || (!images.length && !(editing && editor))) return null;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await work(); } catch (problem) { setError(problem instanceof Error ? problem.message : 'That did not work. Try again.'); } finally { setBusy(false); }
  };
  const move = (index: number, direction: -1 | 1) => {
    const first = images[index];
    const second = images[index + direction];
    if (!editor || !first || !second) return;
    void run(async () => {
      const [a, b] = await Promise.all([editor.updateImage(first.id, { sortOrder: second.sortOrder }), editor.updateImage(second.id, { sortOrder: first.sortOrder })]);
      onChanged(a);
      onChanged(b);
    });
  };

  return (
    <div className="pg-shots">
      {images.map((image, index) => (
        <figure key={image.id} className="pg-shot">
          <GuideImage image={image} loadImage={loadImage} />
          {editing && editor ? (
            <div className="pg-shot-edit">
              <label className="small-text">Caption
                <input type="text" defaultValue={image.caption} maxLength={200} disabled={busy} onBlur={(event) => { const next = event.target.value.trim(); if (next !== image.caption) void run(async () => onChanged(await editor.updateImage(image.id, { caption: next }))); }} />
              </label>
              <div className="row">
                <button type="button" className="btn small" disabled={busy || index === 0} onClick={() => move(index, -1)}>Move up</button>
                <button type="button" className="btn small" disabled={busy || index === images.length - 1} onClick={() => move(index, 1)}>Move down</button>
                <button type="button" className="btn small danger" disabled={busy} onClick={() => { if (window.confirm('Remove this screenshot?')) void run(async () => { await editor.removeImage(image.id); onRemoved(image.id); }); }}>Remove</button>
              </div>
            </div>
          ) : image.caption ? <figcaption>{image.caption}</figcaption> : null}
        </figure>
      ))}
      {editing && editor ? (
        <div className="pg-shot-add">
          <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void run(async () => onAdded(await editor.addImage(guideKey, sectionId, file))); }} />
          <button type="button" className="btn small" disabled={busy} onClick={() => picker.current?.click()}>{busy ? 'Working…' : 'Add a screenshot'}</button>
          <span className="muted small-text">PNG, JPG or WebP, up to 5 MB.</span>
          {error ? <p role="alert" className="field-error">{error}</p> : null}
        </div>
      ) : error ? <p role="alert" className="field-error">{error}</p> : null}
    </div>
  );
}

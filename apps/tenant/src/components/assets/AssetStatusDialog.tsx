'use client';

import { useState } from 'react';
import type { AssetDetail } from '@growthplug-care/shared-types';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import { ASSET_STATUS_DIALOG_COPY } from '../../constants/assets';
import type { AssetStatusMode } from '../../interfaces/asset.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface AssetStatusDialogProps {
  asset: AssetDetail;
  mode: AssetStatusMode;
  onClose: () => void;
  onDone: (asset: AssetDetail) => void;
}

/** Moves an asset between in use, in repair, out of service, retired and disposed of. */
export function AssetStatusDialog({ asset, mode, onClose, onDone }: AssetStatusDialogProps) {
  const copy = ASSET_STATUS_DIALOG_COPY[mode];
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (copy.reasonRequired && reason.trim().length < 3) return setError('Please say why.');
    setBusy(true);
    try {
      const updated = await services.assets.changeStatus(asset.id, mode, reason.trim() || undefined);
      toast(copy.done);
      onDone(updated);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={copy.title} style={{ width: 'min(520px, 100%)' }}>
        <h2>{copy.title}</h2>
        <p className="muted">{asset.name} ({asset.reference})</p>
        <TextAreaField label={copy.label} value={reason} onChange={setReason} required={copy.reasonRequired} rows={3} />
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
          <button type="button" className={`btn ${copy.tone}`} onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : copy.button}</button>
        </div>
      </div>
    </div>
  );
}

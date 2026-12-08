'use client';

import { useEffect, useState } from 'react';
import { ModalDialog, toast } from '@growthplug-care/shared-ui';
import { EVIDENCE_SUPPORT_LABELS } from '../../constants/cqc-ui';
import type { EvidenceLinksDialogProps } from '../../interfaces/evidence.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { EvidenceSupportFields, NO_SUPPORT, supportToLinks, type EvidenceSupport } from './EvidenceSupportFields';

/** What one piece of evidence supports, with links to add or remove. */
export function EvidenceLinksDialog({ evidence, onClose, onChanged }: EvidenceLinksDialogProps) {
  const [extra, setExtra] = useState<EvidenceSupport>(NO_SUPPORT);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setExtra(NO_SUPPORT); }, [evidence?.id]);

  async function addLinks() {
    if (!evidence) return;
    setBusy(true);
    try {
      await services.cqc.addEvidenceLinks(evidence.id, supportToLinks(extra));
      setExtra(NO_SUPPORT);
      const refreshed = await services.cqc.evidenceRegister({ evidenceId: evidence.id, limit: 1 });
      onChanged(refreshed.data[0] ?? evidence);
      toast('Links added.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function removeLink(linkId: string) {
    if (!evidence) return;
    try { await services.cqc.removeEvidenceLink(evidence.id, linkId); onChanged({ ...evidence, links: evidence.links.filter((link) => link.id !== linkId) }); } catch (error) { toast(messageOf(error), 'error'); }
  }

  return (
    <ModalDialog open={!!evidence} title={`Links for “${evidence?.title ?? ''}”`} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Close</button><button type="button" className="btn primary" onClick={addLinks} disabled={busy || !supportToLinks(extra).length}>{busy ? 'Adding…' : 'Add the chosen links'}</button></>}>
      {evidence?.links.length
        ? <ul className="timeline">{evidence.links.map((link) => <li key={link.id}><span><span className="muted">{EVIDENCE_SUPPORT_LABELS[link.entityType] ?? link.entityType}:</span> {link.label}</span><button type="button" className="btn small" style={{ marginLeft: 'auto' }} onClick={() => removeLink(link.id)} aria-label={`Remove link to ${link.label}`}>Remove</button></li>)}</ul>
        : <p className="muted">Not linked to anything yet.</p>}
      <EvidenceSupportFields value={extra} onChange={setExtra} />
    </ModalDialog>
  );
}

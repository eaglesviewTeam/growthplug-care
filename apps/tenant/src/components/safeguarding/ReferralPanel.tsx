'use client';

import { useState } from 'react';
import { SAFEGUARDING_SENT_REFERRAL_STATUSES, type SafeguardingDetail, type SafeguardingReferralStatus } from '@growthplug-care/shared-types';
import { SelectField, StatusFrom, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { SAFEGUARDING_REFERRAL_OPTIONS, SAFEGUARDING_REFERRAL_TONES } from '../../constants/safeguarding';
import type { ReferralDraft } from '../../interfaces/safeguarding.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface ReferralPanelProps {
  detail: SafeguardingDetail;
  onChanged: (detail: SafeguardingDetail) => void;
}

/** Referral to an outside body, kept apart from where the case is internally. */
export function ReferralPanel({ detail, onChanged }: ReferralPanelProps) {
  const { referral, permissions } = detail;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState<ReferralDraft>({ status: referral.status, agency: referral.agency ?? '', reference: referral.reference ?? '', referralDate: referral.date?.slice(0, 10) ?? '', notes: referral.notes ?? '' });
  const set = (key: keyof ReferralDraft) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const sent = SAFEGUARDING_SENT_REFERRAL_STATUSES.includes(form.status as SafeguardingReferralStatus);

  async function save() {
    setBusy(true);
    setError('');
    try {
      onChanged(await services.safeguarding.updateReferral(detail.id, { status: form.status, agency: form.agency || undefined, reference: form.reference || undefined, referralDate: form.referralDate || undefined, notes: form.notes || undefined }));
      toast('Referral details saved.');
      setEditing(false);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="row between">
        <h3 style={{ margin: 0 }}>Referral to an outside agency</h3>
        <StatusFrom map={SAFEGUARDING_REFERRAL_TONES} value={referral.status} />
      </div>
      {!editing ? (
        <>
          {referral.agency ? <p style={{ marginBottom: 0 }}><strong>{referral.agency}</strong>{referral.date ? ` · ${formatDate(referral.date)}` : ''}{referral.reference ? ` · ref ${referral.reference}` : ''}</p> : <p className="muted" style={{ marginBottom: 0 }}>No referral has been made.</p>}
          {referral.notes ? <p style={{ marginBottom: 0 }}>{referral.notes}</p> : null}
          {permissions.canEdit ? <button type="button" className="btn small" style={{ marginTop: '.8rem' }} onClick={() => setEditing(true)}>Update the referral</button> : null}
        </>
      ) : (
        <div className="stack" style={{ marginTop: '.8rem' }}>
          <SelectField label="Where is the referral?" value={form.status} onChange={set('status')} options={SAFEGUARDING_REFERRAL_OPTIONS} />
          {sent ? (
            <div className="form-grid">
              <TextField label="Which agency?" value={form.agency} onChange={set('agency')} required />
              <TextField label="Date referred" type="date" value={form.referralDate} onChange={set('referralDate')} required />
              <TextField label="Their reference" value={form.reference} onChange={set('reference')} />
            </div>
          ) : null}
          <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={3} hint={referral.status === 'PENDING' && form.status === 'NOT_REQUIRED' ? 'Explain why no referral is needed.' : undefined} />
          {error ? <div className="alert r" role="alert">{error}</div> : null}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setEditing(false)} disabled={busy}>Cancel</button>
            <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      )}
    </div>
  );
}

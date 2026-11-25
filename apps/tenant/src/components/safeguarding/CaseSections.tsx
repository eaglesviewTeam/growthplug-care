'use client';

import { useState } from 'react';
import type { SafeguardingDetail } from '@growthplug-care/shared-types';
import { TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { SAFEGUARDING_SECTIONS, type SafeguardingSectionField } from '../../constants/safeguarding';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** The written parts of the case. Each opens for editing only in the stages where it belongs. */
export function CaseSections({ detail, onChanged }: { detail: SafeguardingDetail; onChanged: (detail: SafeguardingDetail) => void }) {
  const [editing, setEditing] = useState<SafeguardingSectionField | null>(null);
  const [text, setText] = useState('');
  const [reviewDate, setReviewDate] = useState('');
  const [busy, setBusy] = useState(false);

  function open(field: SafeguardingSectionField) {
    setText(detail[field] ?? '');
    setReviewDate(detail.reviewDate?.slice(0, 10) ?? '');
    setEditing(field);
  }

  async function save(field: SafeguardingSectionField) {
    setBusy(true);
    try {
      onChanged(await services.safeguarding.update(detail.id, { [field]: text, ...(field === 'followUpActions' && reviewDate ? { reviewDate } : {}) }));
      toast('Saved.');
      setEditing(null);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {SAFEGUARDING_SECTIONS.map((section) => {
        const stageOpen = (section.stages as readonly string[]).includes(detail.status);
        const value = detail[section.field];
        return (
          <div key={section.field} className="card">
            <div className="row between">
              <h3 style={{ margin: 0 }}>{section.title}</h3>
              {detail.permissions.canEdit && stageOpen && editing !== section.field ? <button type="button" className="btn small" onClick={() => open(section.field)}>{value ? 'Edit' : 'Write this'}</button> : null}
            </div>
            {editing === section.field ? (
              <div className="stack" style={{ marginTop: '.6rem' }}>
                <TextAreaField label={section.title} value={text} onChange={setText} rows={6} hint={section.hint} />
                {section.field === 'followUpActions' ? <TextField label="Review date" type="date" value={reviewDate} onChange={setReviewDate} hint="When this case will next be looked at." /> : null}
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" className="btn" onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
                  <button type="button" className="btn primary" onClick={() => save(section.field)} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
                </div>
              </div>
            ) : (
              <>
                <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }} className={value ? undefined : 'muted'}>{value ?? (stageOpen ? 'Nothing written yet.' : `Filled in during ${section.stages[0] === 'ASSESSMENT' ? 'the assessment' : 'the investigation'}.`)}</p>
                {section.field === 'followUpActions' && detail.reviewDate ? <p className={detail.isReviewDue ? 'tone-r small-text' : 'muted small-text'} style={{ marginBottom: 0 }}>Review {detail.isReviewDue ? 'was due' : 'due'} {formatDate(detail.reviewDate)}</p> : null}
              </>
            )}
          </div>
        );
      })}
    </>
  );
}

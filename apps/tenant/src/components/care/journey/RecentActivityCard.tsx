'use client';

import { useEffect, useState } from 'react';
import type { CareDailyLogView } from '@growthplug-care/shared-types';
import { CARE_ACTIVITY_STATE_LABELS } from '@growthplug-care/shared-types';
import { formatDate, toast } from '@growthplug-care/shared-ui';
import { services } from '../../../lib/api';
import { useAiEnabled } from '../../../lib/useAiEnabled';
import { messageOf } from '../../../lib/validation';
import { PersonLabel } from '../../PersonLabel';

const RECENT_ACTIVITY_LIMIT = 15;

/** The last things recorded for this person, so whoever takes over from a handover can see what was done. */
export function RecentActivityCard({ residentId }: { residentId: string }) {
  const [rows, setRows] = useState<CareDailyLogView[] | null>(null);
  useEffect(() => {
    services.careDaily.dailyLog({ residentId, limit: RECENT_ACTIVITY_LIMIT }).then((result) => setRows(result.data)).catch(() => setRows([]));
  }, [residentId]);
  const aiEnabled = useAiEnabled();
  const [summary, setSummary] = useState('');
  const [summarising, setSummarising] = useState(false);

  async function summarise() {
    if (!rows?.length) return;
    setSummarising(true);
    try {
      // Names stay out: only the activity, the outcome and the note are sent.
      const lines = rows.map((row) => `${row.careDate.slice(0, 10)}: ${row.activityTitle} (${CARE_ACTIVITY_STATE_LABELS[row.outcome]})${row.note ? ` - ${row.note}` : ''}`).join('\n');
      setSummary((await services.intelligence.draft({ purpose: 'ACTIVITY_SUMMARY', title: 'Summary of recent activities', details: lines.slice(0, 2000) })).text);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setSummarising(false);
    }
  }

  return (
    <div className="card">
      <div className="row between"><h3 style={{ marginTop: 0 }}>Recent activity</h3>{aiEnabled && rows?.length ? <button type="button" className="btn small" onClick={summarise} disabled={summarising}>{summarising ? 'Summarising…' : '✨ Summarise with AI'}</button> : null}</div>
      {summary ? <div className="alert" role="status" style={{ whiteSpace: 'pre-wrap' }}>{summary}<div className="muted small-text">Written by AI from the list below. Check it before relying on it.</div></div> : null}
      {rows === null ? <div className="skeleton" style={{ height: 44 }} /> : !rows.length ? <p className="muted" style={{ marginBottom: 0 }}>Nothing has been recorded for this person yet.</p> : (
        <ul className="timeline" style={{ marginBottom: 0 }}>
          {rows.map((row) => (
            <li key={row.id}>
              <time>{formatDate(row.careDate)}</time>
              <div><strong>{row.activityTitle}</strong> · {CARE_ACTIVITY_STATE_LABELS[row.outcome]}<div className="cell-sub"><PersonLabel userId={row.recordedById} name={row.recordedByName} />{row.note ? ` · ${row.note}` : ''}</div></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { CARE_FORM_FREQUENCY_LABELS, type StaffFormDue } from '@growthplug-care/shared-types';
import { StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { STAFF_FORM_STATE_TONES } from '../../../constants/staff-forms';
import { services } from '../../../lib/api';
import { FillStaffFormPanel } from './FillStaffFormPanel';

/** The forms assigned to the signed-in person, with when each is next due. Hidden when there are none. */
export function MyStaffForms() {
  const [rows, setRows] = useState<StaffFormDue[]>([]);
  const [filling, setFilling] = useState<StaffFormDue | null>(null);
  const load = () => services.careForms.staffForms.mine().then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  if (!rows.length) return null;
  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <h3 style={{ marginTop: 0 }}>Forms for me to fill in</h3>
      <ul className="timeline">
        {rows.map((row) => (
          <li key={row.assignmentId} className="row between">
            <div style={{ flex: 1, minWidth: 180 }}>
              <div className="cell-title">{row.formName}</div>
              <div className="cell-sub">{CARE_FORM_FREQUENCY_LABELS[row.frequency]}{row.lastCompletedAt ? ` · last done ${formatDate(row.lastCompletedAt)}` : ' · not done yet'}{row.nextDueOn ? ` · next ${formatDate(row.nextDueOn)}` : ''}</div>
            </div>
            <div className="row"><StatusFrom map={STAFF_FORM_STATE_TONES} value={row.state} />{row.state !== 'COMPLETE' ? <button type="button" className="btn small" onClick={() => setFilling(row)}>Fill in</button> : null}</div>
          </li>
        ))}
      </ul>
      {filling ? <FillStaffFormPanel assignmentId={filling.assignmentId} formName={filling.formName} onClose={() => setFilling(null)} onSaved={load} /> : null}
    </div>
  );
}

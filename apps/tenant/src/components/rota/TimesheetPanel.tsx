'use client';

import { useEffect, useState } from 'react';
import { OVERTIME_STATUS_LABELS, formatMinutes, type OvertimeCategoryView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import type { TimesheetPanelProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { clockTime } from '../../lib/clocking';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

/** One timesheet: the person reviews and submits it; a manager verifies, decides overtime, approves or reopens. */
export function TimesheetPanel({ timesheet, own, onClose, onSaved }: TimesheetPanelProps) {
  const canVerify = usePermission('timesheet:edit', timesheet.careHomeId) && !own;
  const canApprove = usePermission('timesheet:approve', timesheet.careHomeId) && !own;
  const [note, setNote] = useState(own ? timesheet.employeeNote ?? '' : '');
  const [categories, setCategories] = useState<OvertimeCategoryView[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [minutes, setMinutes] = useState(String(timesheet.extraMinutes));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const editable = timesheet.status === 'OPEN' || timesheet.status === 'REJECTED';
  const waiting = timesheet.status === 'SUBMITTED' || timesheet.status === 'VERIFIED';

  useEffect(() => {
    if (canApprove && timesheet.extraMinutes) services.timesheets.categories(timesheet.careHomeId).then((rows) => setCategories(rows.filter((row) => row.isActive))).catch(() => setCategories([]));
  }, [canApprove, timesheet.careHomeId, timesheet.extraMinutes]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError('');
    try {
      await action();
      toast(done);
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  const decide = (action: string, done: string) => run(() => services.timesheets.decide({ ids: [timesheet.id], action, ...(note ? { comment: note } : {}) }), done);
  const overtime = (decision: string) => run(() => services.timesheets.overtime(timesheet.id, { decision, ...(decision === 'APPROVE' ? { minutes: Number(minutes), ...(categoryId ? { categoryId } : {}) } : {}) }), 'Overtime decided.');

  const footer = (
    <>
      <button type="button" className="btn" onClick={onClose}>Close</button>
      {own && editable ? <button type="button" className="btn primary" disabled={busy || !!timesheet.problem} onClick={() => run(() => services.timesheets.submit(timesheet.id, note), 'Submitted.')}>Submit</button> : null}
      {canVerify && waiting ? <button type="button" className="btn danger" disabled={busy || !note.trim()} onClick={() => decide('REJECT', 'Sent back.')}>Send back</button> : null}
      {canVerify && timesheet.status === 'SUBMITTED' ? <button type="button" className="btn primary" disabled={busy} onClick={() => decide('VERIFY', 'Verified.')}>Verify</button> : null}
      {canApprove && timesheet.status === 'VERIFIED' ? <button type="button" className="btn primary" disabled={busy || timesheet.overtimeStatus === 'PENDING'} onClick={() => decide('APPROVE', 'Approved.')}>Approve</button> : null}
      {canApprove && timesheet.status === 'APPROVED' ? <button type="button" className="btn danger" disabled={busy || note.trim().length < 5} onClick={() => run(() => services.timesheets.reopen(timesheet.id, note), 'Reopened.')}>Reopen</button> : null}
    </>
  );

  return (
    <SideSlider title={`${timesheet.userName} · ${formatDate(timesheet.workDate)}`} open onClose={onClose} footer={footer}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {timesheet.problem && editable ? <div className="alert r" role="alert">{timesheet.problem}</div> : null}
      <p style={{ marginTop: 0 }}>Rostered {timesheet.shiftStart}–{timesheet.shiftEnd} ({formatMinutes(timesheet.scheduledMinutes)})</p>
      <p>{timesheet.isAbsent ? 'Absent' : `Clocked ${clockTime(timesheet.clockInAt)} – ${clockTime(timesheet.clockOutAt)}, ${formatMinutes(timesheet.breakMinutes)} of breaks`}</p>
      <p>Worked {formatMinutes(timesheet.actualMinutes)} · difference {formatMinutes(timesheet.varianceMinutes)} · payable {formatMinutes(timesheet.payableMinutes)}</p>
      {timesheet.extraMinutes ? <p>Extra time {formatMinutes(timesheet.extraMinutes)}: {OVERTIME_STATUS_LABELS[timesheet.overtimeStatus].toLowerCase()}{timesheet.overtimeCategory ? ` (${timesheet.overtimeCategory})` : ''}</p> : null}
      {timesheet.employeeNote && !own ? <p style={{ whiteSpace: 'pre-wrap' }}><strong>Their note:</strong> {timesheet.employeeNote}</p> : null}
      {timesheet.managerComment ? <p style={{ whiteSpace: 'pre-wrap' }}><strong>Manager:</strong> {timesheet.managerComment}</p> : null}
      {canApprove && timesheet.extraMinutes && timesheet.status !== 'APPROVED' ? (
        <div className="card">
          <TextField label="Overtime minutes to pay" type="number" value={minutes} onChange={setMinutes} />
          {categories.length ? <SelectField label="Category" value={categoryId} onChange={setCategoryId} options={[{ value: '', label: 'Standard rate' }, ...categories.map((row) => ({ value: row.id, label: `${row.name} ×${row.multiplier}` }))]} /> : null}
          <div className="row"><button type="button" className="btn primary" disabled={busy || !Number(minutes)} onClick={() => overtime('APPROVE')}>Approve overtime</button><button type="button" className="btn" disabled={busy} onClick={() => overtime('REJECT')}>Do not pay it</button></div>
        </div>
      ) : null}
      {(own && editable) || (canVerify && waiting) ? <TextAreaField label={own ? 'Note, needed if your hours differ from the plan' : 'Comment, needed to send it back'} value={note} onChange={setNote} rows={3} /> : null}
      {canApprove && timesheet.status === 'APPROVED' ? <TextAreaField label="Reason for reopening" value={note} onChange={setNote} rows={3} /> : null}
      {!own && !canVerify && !canApprove ? <p className="muted small-text">You can read this timesheet but not decide it.</p> : null}
    </SideSlider>
  );
}

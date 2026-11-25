'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { CleaningCheckDetail, CleaningScheduleView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import type { ChecklistLineForm } from '../../interfaces/housekeeping.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { ChecklistEditor } from './ChecklistEditor';

interface SpotCheckPanelProps {
  onClose: () => void;
  onStarted: (check: CleaningCheckDetail) => void;
}

/** A check that is not on a schedule, for example a manager walking the home. It is completed like any other. */
export function SpotCheckPanel({ onClose, onStarted }: SpotCheckPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [careHomeId, setCareHomeId] = useState(contextHomeId || (homes.length === 1 ? homes[0].id : ''));
  const [area, setArea] = useState('');
  const [scheduleId, setScheduleId] = useState('');
  const [schedules, setSchedules] = useState<CleaningScheduleView[]>([]);
  const [lines, setLines] = useState<ChecklistLineForm[]>([{ label: '', critical: false }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setScheduleId('');
    if (!careHomeId) return setSchedules([]);
    services.housekeeping.schedules({ ...OPTIONS_QUERY, careHomeId, active: 'true' }).then((result) => setSchedules(result.data)).catch(() => setSchedules([]));
  }, [careHomeId]);

  async function start() {
    const custom = lines.map((line) => ({ label: line.label.trim(), critical: line.critical })).filter((line) => line.label);
    if (!careHomeId) return setError('Choose the care home.');
    if (area.trim().length < 2) return setError('Say which area you are checking.');
    if (!scheduleId && !custom.length) return setError('Copy a schedule’s checklist, or add at least one line.');
    setBusy(true);
    try {
      const check = await services.housekeeping.createSpotCheck({ careHomeId, area: area.trim(), ...(scheduleId ? { scheduleId } : { checklist: custom }) });
      toast('Spot check started.');
      onStarted(check);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Start a spot check" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={start} disabled={busy}>{busy ? 'Starting…' : 'Start the check'}</button></>}>
      {error ? <div className="alert r" role="alert" style={{ marginBottom: '1rem' }}>{error}</div> : null}
      <SelectField label="Care home" value={careHomeId} onChange={setCareHomeId} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" required />
      <TextField label="Area" value={area} onChange={setArea} placeholder="e.g. First floor bathrooms" required />
      <SelectField label="Use the checklist from a schedule" value={scheduleId} onChange={setScheduleId} options={schedules.map((schedule) => ({ value: schedule.id, label: `${schedule.title} (${schedule.area})` }))} placeholder="No, I will write my own" />
      {scheduleId ? null : <ChecklistEditor lines={lines} onChange={setLines} />}
    </SideSlider>
  );
}

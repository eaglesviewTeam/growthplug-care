'use client';

import { useState } from 'react';
import { TextField, toast } from '@growthplug-care/shared-ui';
import type { ContractRowProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

export function ContractRow({ careHomeId, contract }: ContractRowProps) {
  const [hours, setHours] = useState(contract.contractedWeeklyHours?.toString() ?? '');
  const [rate, setRate] = useState(contract.hourlyRate?.toString() ?? '');

  async function save() {
    try {
      await services.timesheets.saveContract(careHomeId, contract.userId, { contractedWeeklyHours: hours ? Number(hours) : null, hourlyRate: rate ? Number(rate) : null });
      toast('Saved.');
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <li className="row between">
      <div className="cell-title" style={{ flex: 1, minWidth: 140 }}>{contract.userName}</div>
      <TextField label="Weekly hours" type="number" value={hours} onChange={setHours} />
      <TextField label="Hourly rate" type="number" value={rate} onChange={setRate} />
      <button type="button" className="btn small" onClick={save}>Save</button>
    </li>
  );
}

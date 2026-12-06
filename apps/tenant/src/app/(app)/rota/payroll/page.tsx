'use client';

import { useEffect, useState } from 'react';
import type { OvertimeCategoryView, StaffContractView } from '@growthplug-care/shared-types';
import { PageHeader, TextField, toast } from '@growthplug-care/shared-ui';
import { ContractRow } from '../../../../components/rota/ContractRow';
import { RotaTabs } from '../../../../components/rota/RotaTabs';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function PaySetupPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [categories, setCategories] = useState<OvertimeCategoryView[]>([]);
  const [contracts, setContracts] = useState<StaffContractView[]>([]);
  const [name, setName] = useState('');
  const [multiplier, setMultiplier] = useState('1.5');

  useEffect(() => {
    setCategories([]);
    setContracts([]);
    if (!careHomeId) return;
    services.timesheets.categories(careHomeId).then(setCategories).catch((failure) => toast(messageOf(failure), 'error'));
    services.timesheets.contracts(careHomeId).then(setContracts).catch((failure) => toast(messageOf(failure), 'error'));
  }, [careHomeId]);

  async function save(data: Record<string, unknown>, id?: string) {
    try {
      setCategories(await services.timesheets.saveCategory(careHomeId, data, id));
      setName('');
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <>
      <PageHeader title="Pay setup" subtitle="Overtime categories, contracted hours and rates for this home." />
      <RotaTabs />
      {!careHomeId ? <div className="card empty"><strong>Choose a care home to set up pay</strong></div> : (
        <div className="stack">
          <section className="card">
            <h3 style={{ marginTop: 0 }}>Overtime categories</h3>
            <ul className="timeline">
              {categories.map((row) => (
                <li key={row.id} className="row between">
                  <div className="cell-title">{row.name} ×{row.multiplier}{row.isActive ? '' : ' (not in use)'}</div>
                  <button type="button" className="btn small" onClick={() => save({ name: row.name, multiplier: row.multiplier, isActive: !row.isActive }, row.id)}>{row.isActive ? 'Stop using' : 'Use again'}</button>
                </li>
              ))}
            </ul>
            <TextField label="Category name" value={name} onChange={setName} />
            <TextField label="Pay multiplier" type="number" value={multiplier} onChange={setMultiplier} />
            <button type="button" className="btn primary" disabled={name.trim().length < 2} onClick={() => save({ name, multiplier: Number(multiplier) })}>Add category</button>
          </section>
          <section className="card">
            <h3 style={{ marginTop: 0 }}>Contracted hours and rates</h3>
            <ul className="timeline">{contracts.map((contract) => <ContractRow key={`${careHomeId}-${contract.userId}`} careHomeId={careHomeId} contract={contract} />)}</ul>
          </section>
        </div>
      )}
    </>
  );
}

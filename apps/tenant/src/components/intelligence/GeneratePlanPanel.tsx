'use client';

import { useState } from 'react';
import type { ImprovementPlanDetail, ImprovementPlanInput } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { PLAN_INPUT_OPTIONS } from '../../constants/intelligence';
import { services } from '../../lib/api';
import { useOrganisationPermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface GeneratePlanPanelProps {
  onClose: () => void;
  onCreated: (plan: ImprovementPlanDetail) => void;
}

/** Chooses where the plan applies and what it is built from. The result is a draft to edit and approve. */
export function GeneratePlanPanel({ onClose, onCreated }: GeneratePlanPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHome = useCareHomeStore((state) => state.careHomeId);
  const canGroup = useOrganisationPermission('insight:create');
  const [careHomeId, setCareHomeId] = useState(contextHome || (canGroup ? '' : (homes[0]?.id ?? '')));
  const [title, setTitle] = useState('');
  const [inputs, setInputs] = useState<ImprovementPlanInput[]>(['OVERDUE_ACTIONS', 'RECURRING_FINDINGS', 'COMPLIANCE_GAPS']);
  const [busy, setBusy] = useState(false);
  const toggle = (value: ImprovementPlanInput) => setInputs((current) => (current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]));

  async function generate() {
    if (!inputs.length) return toast('Choose at least one thing to build the plan from.', 'error');
    setBusy(true);
    try {
      const plan = await services.intelligence.plans.generate({ inputs, ...(careHomeId ? { careHomeId } : {}), ...(title.trim() ? { title: title.trim() } : {}) });
      toast('Draft plan created. Read it through before approving.');
      onCreated(plan);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Draft an improvement plan"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={generate} disabled={busy || !inputs.length}>{busy ? 'Drafting…' : 'Draft the plan'}</button></>}
    >
      <SelectField label="Where does it apply?" value={careHomeId} onChange={setCareHomeId} placeholder={canGroup ? 'The whole group' : 'Choose a care home…'} options={homes.map((home) => ({ value: home.id, label: home.name }))} />
      <TextField label="Title (optional)" value={title} onChange={setTitle} maxLength={160} placeholder="Leave blank for a standard title" />
      <fieldset style={{ border: 0, padding: 0, margin: '1rem 0 0' }}>
        <legend><strong>Build it from</strong></legend>
        {PLAN_INPUT_OPTIONS.map((option) => <CheckboxField key={option.value} label={option.label} checked={inputs.includes(option.value)} onChange={() => toggle(option.value)} />)}
      </fieldset>
      <p className="cell-sub">Only counts, references and short category names are used. Resident names, safeguarding details and complaint wording are never included.</p>
    </SideSlider>
  );
}

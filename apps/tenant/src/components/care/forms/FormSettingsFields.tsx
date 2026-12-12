'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { CheckboxField, MultiSelectField, SelectField, type SelectOption } from '@growthplug-care/shared-ui';
import { FORM_APPROVER_OPTIONS, FORM_STAGE_OPTIONS } from '../../../constants/care-forms';
import type { FormSettingsFieldsProps } from '../../../interfaces/care-form.interface';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';

/** Which parts of the care journey a form belongs to, and whether and by whom a completed form is approved. */
export function FormSettingsFields({ value, onChange, disabled }: FormSettingsFieldsProps) {
  const canListPeople = usePermission('user:view');
  const [people, setPeople] = useState<SelectOption[]>([]);
  useEffect(() => {
    if (canListPeople) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED').map((person) => ({ value: person.id, label: person.displayName })))).catch(() => undefined);
  }, [canListPeople]);
  const set = (patch: Partial<typeof value>) => onChange({ ...value, ...patch });
  return (
    <>
      <MultiSelectField label="Part of the care journey" options={FORM_STAGE_OPTIONS} value={value.stages} onChange={(stages) => set({ stages })} hint="Choose every stage this form is used at." disabled={disabled} />
      <CheckboxField label="Approval needed once someone has filled it in" checked={value.approvalRequired} onChange={(approvalRequired) => set({ approvalRequired })} disabled={disabled} />
      {value.approvalRequired ? (
        <>
          <SelectField label="Who approves it?" value={value.approverType} onChange={(approverType) => set({ approverType })} options={FORM_APPROVER_OPTIONS} disabled={disabled} />
          {value.approverType === 'PERSON' ? <SelectField label="Approver" value={value.approverId} onChange={(approverId) => set({ approverId })} options={people} placeholder="Choose a person" disabled={disabled} required /> : null}
        </>
      ) : null}
    </>
  );
}

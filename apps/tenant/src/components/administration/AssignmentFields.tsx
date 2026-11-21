'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { RegionView, RoleView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, TextField } from '@growthplug-care/shared-ui';
import { SCOPE_OPTIONS } from '../../constants/administration';
import type { AssignmentFormState } from '../../interfaces/administration.interface';
import { services } from '../../lib/api';
import { useOrganisationPermission, usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';

export const EMPTY_ASSIGNMENT: AssignmentFormState = { roleId: '', scopeType: 'CARE_HOME', regionId: '', careHomeId: '', readOnly: false, expiresAt: '' };

/** Turns the form into the API payload, dropping fields that do not apply to the chosen scope. */
export function toAssignmentPayload(form: AssignmentFormState) {
  return {
    roleId: form.roleId,
    scopeType: form.scopeType,
    regionId: form.scopeType === 'REGION' ? form.regionId : undefined,
    careHomeId: form.scopeType === 'CARE_HOME' ? form.careHomeId : undefined,
    readOnly: form.readOnly || undefined,
    expiresAt: form.expiresAt || undefined,
  };
}

export function assignmentProblem(form: AssignmentFormState): string | null {
  if (!form.roleId) return 'Choose a role.';
  if (form.scopeType === 'CARE_HOME' && !form.careHomeId) return 'Choose a care home.';
  if (form.scopeType === 'REGION' && !form.regionId) return 'Choose a region.';
  return null;
}

export function AssignmentFields({ value, onChange }: { value: AssignmentFormState; onChange: (value: AssignmentFormState) => void }) {
  const homes = useCareHomeStore((state) => state.homes);
  const organisationWide = useOrganisationPermission('user:assign');
  const canViewRegions = usePermission('region:view');
  const [roles, setRoles] = useState<RoleView[]>([]);
  const [regions, setRegions] = useState<RegionView[]>([]);
  const patch = (changes: Partial<AssignmentFormState>) => onChange({ ...value, ...changes });

  useEffect(() => {
    services.roles.list().then(setRoles).catch(() => undefined);
    if (organisationWide && canViewRegions) services.regions.list(OPTIONS_QUERY).then((result) => setRegions(result.data)).catch(() => undefined);
  }, [organisationWide, canViewRegions]);

  return (
    <>
      <SelectField label="Role" value={value.roleId} onChange={(roleId) => patch({ roleId })} placeholder="Choose a role…" options={roles.map((role) => ({ value: role.id, label: role.name }))} hint={roles.find((role) => role.id === value.roleId)?.description ?? undefined} required />
      <SelectField label="Where does it apply?" value={value.scopeType} onChange={(scopeType) => patch({ scopeType })} options={organisationWide ? SCOPE_OPTIONS : SCOPE_OPTIONS.slice(0, 1)} />
      {value.scopeType === 'CARE_HOME' ? <SelectField label="Care home" value={value.careHomeId} onChange={(careHomeId) => patch({ careHomeId })} placeholder="Choose…" options={homes.map((home) => ({ value: home.id, label: home.name }))} required /> : null}
      {value.scopeType === 'REGION' ? <SelectField label="Region" value={value.regionId} onChange={(regionId) => patch({ regionId })} placeholder="Choose…" options={regions.map((region) => ({ value: region.id, label: region.name }))} required /> : null}
      <CheckboxField label="Read-only: can look but not change anything" checked={value.readOnly} onChange={(readOnly) => patch({ readOnly })} />
      <TextField label="Temporary access until" type="date" value={value.expiresAt} onChange={(expiresAt) => patch({ expiresAt })} hint="Leave empty for ongoing access." />
    </>
  );
}

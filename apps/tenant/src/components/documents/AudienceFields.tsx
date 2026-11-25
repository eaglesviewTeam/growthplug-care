'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { DepartmentView, RoleView } from '@growthplug-care/shared-types';
import { CheckboxField, TextField } from '@growthplug-care/shared-ui';
import type { AudienceFormValue } from '../../interfaces/document.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';

interface AudienceFieldsProps {
  value: AudienceFormValue;
  onChange: (value: AudienceFormValue) => void;
  /** Home documents are asked of everyone in that home when nothing is chosen. */
  forHome: boolean;
}

const toggle = (list: string[], item: string) => (list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item]);

/** Who has to read and acknowledge the document. */
export function AudienceFields({ value, onChange, forHome }: AudienceFieldsProps) {
  const canViewDepartments = usePermission('department:view');
  const canViewRoles = usePermission('role:view');
  const [departments, setDepartments] = useState<DepartmentView[]>([]);
  const [roles, setRoles] = useState<RoleView[]>([]);

  useEffect(() => {
    if (canViewDepartments) services.departments.list(OPTIONS_QUERY).then((result) => setDepartments(result.data)).catch(() => undefined);
    if (canViewRoles) services.roles.list().then((result) => setRoles(result)).catch(() => undefined);
  }, [canViewDepartments, canViewRoles]);

  return (
    <fieldset className="card" style={{ margin: 0 }}>
      <legend><strong>Who has to read it?</strong></legend>
      <p className="muted small-text" style={{ marginTop: 0 }}>
        {forHome ? 'Leave everything empty to ask everyone who works in this home.' : 'Choose at least one group, or everyone. Nobody is asked if nothing is chosen.'}
      </p>
      <CheckboxField label="Everyone who works here" checked={value.allStaff} onChange={(allStaff) => onChange({ ...value, allStaff })} />
      {!value.allStaff ? (
        <>
          <TextField label="Job titles" value={value.jobTitles} onChange={(jobTitles) => onChange({ ...value, jobTitles })} hint="Separate with commas, for example Care Assistant, Nurse" />
          {departments.length ? (
            <div className="field"><span className="label-like">Departments</span>
              {departments.map((department) => <CheckboxField key={department.id} label={department.name} checked={value.departmentIds.includes(department.id)} onChange={() => onChange({ ...value, departmentIds: toggle(value.departmentIds, department.id) })} />)}
            </div>
          ) : null}
          {roles.length ? (
            <div className="field"><span className="label-like">Roles</span>
              {roles.map((role) => <CheckboxField key={role.id} label={role.name} checked={value.roleKeys.includes(role.key)} onChange={() => onChange({ ...value, roleKeys: toggle(value.roleKeys, role.key) })} />)}
            </div>
          ) : null}
        </>
      ) : null}
    </fieldset>
  );
}

/** The audience the API stores, from what the form holds. */
export function audienceFromForm(value: AudienceFormValue) {
  return {
    allStaff: value.allStaff || undefined,
    jobTitles: value.jobTitles.split(',').map((title) => title.trim()).filter(Boolean),
    departmentIds: value.departmentIds,
    roleKeys: value.roleKeys,
  };
}

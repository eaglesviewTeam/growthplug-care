'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { DepartmentView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { AssignmentFields, EMPTY_ASSIGNMENT, assignmentProblem, toAssignmentPayload } from './AssignmentFields';

export function InviteUserPanel({ onClose, onInvited }: { onClose: () => void; onInvited: () => void }) {
  const canViewDepartments = usePermission('department:view');
  const [departments, setDepartments] = useState<DepartmentView[]>([]);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', jobTitle: '', employeeId: '', departmentId: '' });
  const [assignment, setAssignment] = useState(EMPTY_ASSIGNMENT);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewDepartments) services.departments.list(OPTIONS_QUERY).then((result) => setDepartments(result.data.filter((department) => department.isActive))).catch(() => undefined);
  }, [canViewDepartments]);

  async function invite() {
    const found = validateFields(form, { firstName: [rules.required('First name')], lastName: [rules.required('Last name')], email: [rules.email] });
    const problem = assignmentProblem(assignment);
    if (problem) found['assignment'] = problem;
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { ...form, assignments: [toAssignmentPayload(assignment)] };
      for (const key of Object.keys(form)) if (payload[key] === '') delete payload[key];
      await services.users.invite(payload);
      toast(`Invitation sent to ${form.email}.`);
      onInvited();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Invite someone" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={invite} disabled={busy}>{busy ? 'Sending…' : 'Send invitation'}</button></>}>
      <p className="muted" style={{ marginTop: 0 }}>They will get an email with a link to choose their own password.</p>
      <div className="form-grid">
        <TextField label="First name" value={form.firstName} onChange={set('firstName')} error={errors['firstName']} required />
        <TextField label="Last name" value={form.lastName} onChange={set('lastName')} error={errors['lastName']} required />
      </div>
      <TextField label="Work email" type="email" value={form.email} onChange={set('email')} error={errors['email']} required />
      <div className="form-grid">
        <TextField label="Job title" value={form.jobTitle} onChange={set('jobTitle')} />
        <TextField label="Phone" type="tel" value={form.phone} onChange={set('phone')} />
        <TextField label="Employee ID" value={form.employeeId} onChange={set('employeeId')} />
        {departments.length ? <SelectField label="Department" value={form.departmentId} onChange={set('departmentId')} placeholder="Not set" options={departments.map((department) => ({ value: department.id, label: department.name }))} /> : null}
      </div>
      <h3 style={{ marginTop: '.6rem' }}>What can they do?</h3>
      <AssignmentFields value={assignment} onChange={setAssignment} />
      {errors['assignment'] ? <div className="alert r" role="alert">{errors['assignment']}</div> : null}
    </SideSlider>
  );
}

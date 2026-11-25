'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { DepartmentView, RoleView, TrainingCourseView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { CourseForm } from '../../interfaces/workforce.interface';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

const blank: CourseForm = { code: '', name: '', description: '', category: '', validityMonths: '12', isMandatory: true, source: 'MANUAL', externalCode: '', isActive: true, allStaff: false, jobTitles: '', departmentIds: [], roleKeys: [], careHomeIds: [] };

function toForm(course: TrainingCourseView | undefined): CourseForm {
  if (!course) return blank;
  return {
    code: course.code,
    name: course.name,
    description: course.description ?? '',
    category: course.category ?? '',
    validityMonths: course.validityMonths ? String(course.validityMonths) : '',
    isMandatory: course.isMandatory,
    source: course.source,
    externalCode: course.externalCode ?? '',
    isActive: course.isActive,
    allStaff: !!course.audience.allStaff,
    jobTitles: (course.audience.jobTitles ?? []).join(', '),
    departmentIds: course.audience.departmentIds ?? [],
    roleKeys: course.audience.roleKeys ?? [],
    careHomeIds: course.audience.careHomeIds ?? [],
  };
}

function CheckList({ legend, items, chosen, onToggle }: { legend: string; items: Array<{ value: string; label: string }>; chosen: string[]; onToggle: (value: string) => void }) {
  if (!items.length) return null;
  return (
    <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend style={{ fontWeight: 600, marginBottom: '.25rem' }}>{legend}</legend>
      {items.map((item) => <CheckboxField key={item.value} label={item.label} checked={chosen.includes(item.value)} onChange={() => onToggle(item.value)} />)}
    </fieldset>
  );
}

const toggled = (list: string[], value: string) => (list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value]);

/** Creates or edits a course and says who it applies to. Any one matching rule includes the person. */
export function CoursePanel({ course, onClose, onSaved }: { course?: TrainingCourseView; onClose: () => void; onSaved: () => void }) {
  const homes = useCareHomeStore((state) => state.homes);
  const [form, setForm] = useState<CourseForm>(toForm(course));
  const [departments, setDepartments] = useState<DepartmentView[]>([]);
  const [roles, setRoles] = useState<RoleView[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof CourseForm>(key: K) => (value: CourseForm[K]) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    services.departments.list(OPTIONS_QUERY).then((result) => setDepartments(result.data)).catch(() => undefined);
    services.roles.list().then(setRoles).catch(() => undefined);
  }, []);

  async function save() {
    const found = validateFields({ code: form.code, name: form.name }, { code: [rules.minLength(2, 'The code')], name: [rules.minLength(2, 'The name')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    const payload = {
      code: form.code,
      name: form.name,
      description: form.description || undefined,
      category: form.category || undefined,
      validityMonths: form.validityMonths ? Number(form.validityMonths) : undefined,
      isMandatory: form.isMandatory,
      source: form.source,
      externalCode: form.externalCode || undefined,
      isActive: form.isActive,
      audience: { allStaff: form.allStaff, jobTitles: form.jobTitles.split(',').map((title) => title.trim()).filter(Boolean), departmentIds: form.departmentIds, roleKeys: form.roleKeys, careHomeIds: form.careHomeIds },
    };
    setBusy(true);
    try {
      if (course) await services.workforce.updateCourse(course.id, payload);
      else await services.workforce.createCourse(payload);
      toast('Course saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={course ? 'Edit course' : 'New course'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save course'}</button></>}
    >
      <div className="form-grid">
        <TextField label="Code" value={form.code} onChange={set('code')} error={errors['code']} required hint="Short and unique, e.g. FIRE" />
        <TextField label="Category" value={form.category} onChange={set('category')} />
      </div>
      <TextField label="Course name" value={form.name} onChange={set('name')} error={errors['name']} required />
      <TextAreaField label="Description" value={form.description} onChange={set('description')} rows={2} />
      <div className="form-grid">
        <TextField label="Valid for (months)" type="number" value={form.validityMonths} onChange={set('validityMonths')} hint="Leave blank if it never expires." />
        <SelectField label="Where completions come from" value={form.source} onChange={set('source')} options={[{ value: 'MANUAL', label: 'Recorded by hand' }, { value: 'BUDLEARN', label: 'BudLearn' }]} />
      </div>
      {form.source === 'BUDLEARN' ? <TextField label="BudLearn course code" value={form.externalCode} onChange={set('externalCode')} /> : null}
      <CheckboxField label="Mandatory: counts towards a person's training compliance" checked={form.isMandatory} onChange={set('isMandatory')} />
      <CheckboxField label="Course is in use" checked={form.isActive} onChange={set('isActive')} />
      <h4 style={{ marginBottom: 0 }}>Who needs this course</h4>
      <p className="muted small-text" style={{ marginTop: 0 }}>Anyone matching any choice below needs it.</p>
      <CheckboxField label="All staff" checked={form.allStaff} onChange={set('allStaff')} />
      <TextField label="Job titles" value={form.jobTitles} onChange={set('jobTitles')} hint="Separate several with commas, e.g. Senior Nurse, Cook" />
      <CheckList legend="Departments" items={departments.map((department) => ({ value: department.id, label: department.name }))} chosen={form.departmentIds} onToggle={(value) => set('departmentIds')(toggled(form.departmentIds, value))} />
      <CheckList legend="Roles" items={roles.map((role) => ({ value: role.key, label: role.name }))} chosen={form.roleKeys} onToggle={(value) => set('roleKeys')(toggled(form.roleKeys, value))} />
      <CheckList legend="Care homes" items={homes.map((home) => ({ value: home.id, label: home.name }))} chosen={form.careHomeIds} onToggle={(value) => set('careHomeIds')(toggled(form.careHomeIds, value))} />
    </SideSlider>
  );
}

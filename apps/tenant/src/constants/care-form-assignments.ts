import { CARE_FORM_FREQUENCY_LABELS } from '@growthplug-care/shared-types';

export const FREQUENCY_OPTIONS = Object.entries(CARE_FORM_FREQUENCY_LABELS).map(([value, label]) => ({ value, label }));
export const ASSIGNMENT_SCOPE_OPTIONS = {
  RESIDENT: [{ value: 'EVERYONE', label: 'Every resident' }, { value: 'ONE', label: 'One resident (replaces the general setting for them)' }],
  STAFF: [{ value: 'EVERYONE', label: 'All staff' }, { value: 'ONE', label: 'One person (replaces the general setting for them)' }],
};
export const ASSIGNMENT_COPY = {
  RESIDENT: { title: 'Forms for residents', lede: 'Forms staff fill in about residents. With no dates a form applies to every resident indefinitely; setting one for a resident replaces the general setting for them.', noun: 'resident' },
  STAFF: { title: 'Forms for staff', lede: 'Forms staff fill in about themselves, or that other staff fill in for them.', noun: 'staff member' },
};

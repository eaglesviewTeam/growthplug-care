import type { ContinuityContactView } from '@growthplug-care/shared-types';

export type ContinuityTab = 'plans' | 'checks' | 'missed';

/** A contact as typed into the form, before it is saved. */
export interface ContactFormRow {
  name: string;
  role: string;
  phone: string;
  email: string;
}

export const emptyContactRow = (): ContactFormRow => ({ name: '', role: '', phone: '', email: '' });

export const contactRowsFrom = (contacts: ContinuityContactView[]): ContactFormRow[] =>
  contacts.map((contact) => ({ name: contact.name, role: contact.role ?? '', phone: contact.phone, email: contact.email ?? '' }));

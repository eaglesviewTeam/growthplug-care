export const APPOINTMENT_KINDS = ['GP', 'HOSPITAL', 'DENTIST', 'OPTICIAN', 'CHIROPODY', 'THERAPY', 'OTHER'] as const;
export type AppointmentKind = (typeof APPOINTMENT_KINDS)[number];
export const APPOINTMENT_KIND_LABELS: Record<AppointmentKind, string> = { GP: 'GP', HOSPITAL: 'Hospital', DENTIST: 'Dentist', OPTICIAN: 'Optician', CHIROPODY: 'Chiropody', THERAPY: 'Therapy', OTHER: 'Other' };

export const APPOINTMENT_STATUSES = ['SCHEDULED', 'DONE', 'CANCELLED'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = { SCHEDULED: 'Coming up', DONE: 'Went ahead', CANCELLED: 'Cancelled' };

export interface AppointmentView {
  id: string;
  careHomeId: string;
  residentId: string;
  residentName: string;
  title: string;
  kind: AppointmentKind;
  startsAt: string;
  location: string | null;
  withWhom: string | null;
  notes: string | null;
  status: AppointmentStatus;
  outcome: string | null;
  createdByName: string;
}

export const CARE_NOTE_CATEGORIES = ['GENERAL', 'HEALTH', 'MOOD', 'EATING_AND_DRINKING', 'FAMILY', 'OTHER'] as const;
export type CareNoteCategory = (typeof CARE_NOTE_CATEGORIES)[number];
export const CARE_NOTE_CATEGORY_LABELS: Record<CareNoteCategory, string> = { GENERAL: 'General', HEALTH: 'Health', MOOD: 'Mood and behaviour', EATING_AND_DRINKING: 'Eating and drinking', FAMILY: 'Family and visitors', OTHER: 'Other' };

export interface CareNoteView {
  id: string;
  careHomeId: string;
  residentId: string;
  residentName: string;
  category: CareNoteCategory;
  body: string;
  recordedById: string;
  recordedByName: string;
  recordedAt: string;
}

/** A person to contact about a resident, for the family and contacts list across residents. */
export interface ContactOverviewRow {
  id: string;
  residentId: string;
  residentName: string;
  careHomeId: string;
  name: string;
  relationship: string | null;
  phone: string | null;
  email: string | null;
  isNextOfKin: boolean;
  isEmergencyContact: boolean;
  hasLastingPowerOfAttorney: boolean;
}

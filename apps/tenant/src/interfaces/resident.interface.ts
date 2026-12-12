import type { ResidentStatus } from '@growthplug-care/shared-types';

/** The profile form, used to record an enquiry and to edit a resident. Everything is text so the fields stay editable. */
export interface ResidentProfileForm {
  careHomeId: string;
  firstName: string;
  lastName: string;
  preferredName: string;
  dateOfBirth: string;
  gender: string;
  nhsNumber: string;
  fundingType: string;
  previousAddress: string;
  gpName: string;
  gpPractice: string;
  gpPhone: string;
  /** Comma separated in the form, sent as a list. */
  allergies: string;
  medicalConditions: string;
  mobility: string;
  communicationNeeds: string;
  religion: string;
  culturalNeeds: string;
  lackOfCapacity: boolean;
  dolsInPlace: boolean;
  dolsExpiry: string;
  resuscitationStatus: string;
  keyWorkerId: string;
  notes: string;
}

export interface ContactForm {
  name: string;
  relationship: string;
  phone: string;
  email: string;
  isNextOfKin: boolean;
  isEmergencyContact: boolean;
  hasLastingPowerOfAttorney: boolean;
  powerOfAttorneyType: string;
  notes: string;
}

export interface RoomForm {
  careHomeId: string;
  name: string;
  floor: string;
  roomType: string;
  capacity: string;
  status: string;
  notes: string;
}

/** What the change-of-status dialog asks for. Each status uses the fields it needs. */
export interface TransitionForm {
  reason: string;
  date: string;
  roomId: string;
  overrideReason: string;
}

export interface TransitionCopy {
  title: string;
  button: string;
  tone: 'primary' | 'danger';
  intro: string;
  reasonLabel: string | null;
  reasonRequired: boolean;
  dateLabel: string | null;
  needsRoom: boolean;
}

export type TransitionCopyMap = Record<ResidentStatus, TransitionCopy>;

/** One line of a bulk room upload, checked before anything is saved. */
export interface BulkRoomRow {
  line: number;
  name: string;
  floor: string;
  roomType: string;
  capacity: number;
  problem: string;
}

import {
  POWER_OF_ATTORNEY_TYPES,
  RESIDENT_ENTRY_CATEGORIES,
  RESIDENT_FUNDING_TYPES,
  RESIDENT_RESUSCITATION_LABELS,
  RESIDENT_RESUSCITATION_STATUSES,
  RESIDENT_STATUSES,
  RESIDENT_STATUS_LABELS,
  ROOM_TYPES,
  type AssessmentType,
  type ReadinessItem,
  type ResidentStatus,
} from '@growthplug-care/shared-types';
import type { ContactForm, ResidentProfileForm, RoomForm, TransitionCopyMap, TransitionForm } from '../interfaces/resident.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export const RESIDENT_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  ENQUIRY: { tone: 'n', label: RESIDENT_STATUS_LABELS.ENQUIRY },
  ASSESSMENT: { tone: 'b', label: RESIDENT_STATUS_LABELS.ASSESSMENT },
  OFFERED: { tone: 'b', label: RESIDENT_STATUS_LABELS.OFFERED },
  ADMITTED: { tone: 'g', label: RESIDENT_STATUS_LABELS.ADMITTED },
  ON_LEAVE: { tone: 'a', label: RESIDENT_STATUS_LABELS.ON_LEAVE },
  IN_HOSPITAL: { tone: 'a', label: RESIDENT_STATUS_LABELS.IN_HOSPITAL },
  DISCHARGED: { tone: 'n', label: RESIDENT_STATUS_LABELS.DISCHARGED },
  DECEASED: { tone: 'n', label: RESIDENT_STATUS_LABELS.DECEASED },
  DECLINED: { tone: 'n', label: RESIDENT_STATUS_LABELS.DECLINED },
};

export const ROOM_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  AVAILABLE: { tone: 'g', label: 'Available' },
  OCCUPIED: { tone: 'b', label: 'Occupied' },
  RESERVED: { tone: 'a', label: 'Reserved' },
  OUT_OF_SERVICE: { tone: 'r', label: 'Out of service' },
};

export const RESIDENT_STATUS_OPTIONS = RESIDENT_STATUSES.map((value) => ({ value, label: RESIDENT_STATUS_LABELS[value] }));
export const RESIDENT_GROUP_OPTIONS = [
  { value: '', label: 'Everyone I can see' },
  { value: 'current', label: 'Living in the home' },
  { value: 'pending', label: 'Enquiries and offers' },
  { value: 'closed', label: 'Left, declined or died' },
];
export const RESUSCITATION_OPTIONS = RESIDENT_RESUSCITATION_STATUSES.map((value) => ({ value, label: RESIDENT_RESUSCITATION_LABELS[value] }));
export const FUNDING_OPTIONS = RESIDENT_FUNDING_TYPES.map((value) => ({ value, label: value }));
export const ENTRY_CATEGORY_OPTIONS = RESIDENT_ENTRY_CATEGORIES.map((value) => ({ value, label: value }));
export const ATTORNEY_OPTIONS = POWER_OF_ATTORNEY_TYPES.map((value) => ({ value, label: value }));
export const ROOM_TYPE_OPTIONS = ROOM_TYPES.map((value) => ({ value, label: value }));
export const GENDER_OPTIONS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'].map((value) => ({ value, label: value }));

export const EMPTY_PROFILE_FORM: ResidentProfileForm = {
  careHomeId: '',
  firstName: '',
  lastName: '',
  preferredName: '',
  dateOfBirth: '',
  gender: '',
  nhsNumber: '',
  fundingType: '',
  previousAddress: '',
  gpName: '',
  gpPractice: '',
  gpPhone: '',
  allergies: '',
  medicalConditions: '',
  mobility: '',
  communicationNeeds: '',
  religion: '',
  culturalNeeds: '',
  lackOfCapacity: false,
  dolsInPlace: false,
  dolsExpiry: '',
  resuscitationStatus: 'NOT_RECORDED',
  keyWorkerId: '',
  notes: '',
};

export const EMPTY_CONTACT_FORM: ContactForm = { name: '', relationship: '', phone: '', email: '', isNextOfKin: false, isEmergencyContact: true, hasLastingPowerOfAttorney: false, powerOfAttorneyType: '', notes: '' };
export const EMPTY_ROOM_FORM: RoomForm = { careHomeId: '', name: '', floor: '', roomType: 'Single en-suite', capacity: '1', status: '', notes: '' };
export const EMPTY_TRANSITION_FORM: TransitionForm = { reason: '', date: '', roomId: '', overrideReason: '' };

/** What each change of status asks for, in plain words. */
export const TRANSITION_COPY: TransitionCopyMap = {
  ENQUIRY: { title: 'Back to enquiry', button: 'Change', tone: 'primary', intro: '', reasonLabel: null, reasonRequired: false, dateLabel: null, needsRoom: false },
  ASSESSMENT: { title: 'Start the assessment', button: 'Start assessment', tone: 'primary', intro: 'Record that the home is now assessing whether it can meet this person’s needs.', reasonLabel: null, reasonRequired: false, dateLabel: null, needsRoom: false },
  OFFERED: { title: 'Offer a place', button: 'Offer the place', tone: 'primary', intro: 'You can hold a room for them now, or choose one when they are admitted.', reasonLabel: null, reasonRequired: false, dateLabel: null, needsRoom: false },
  ADMITTED: { title: 'Admit this resident', button: 'Admit', tone: 'primary', intro: 'Choose their room and the day they move in.', reasonLabel: null, reasonRequired: false, dateLabel: 'Admission date', needsRoom: true },
  ON_LEAVE: { title: 'Record leave', button: 'Record leave', tone: 'primary', intro: 'Their bed stays held while they are away.', reasonLabel: null, reasonRequired: false, dateLabel: null, needsRoom: false },
  IN_HOSPITAL: { title: 'Record a hospital stay', button: 'Record hospital stay', tone: 'primary', intro: 'Their bed stays held while they are in hospital.', reasonLabel: null, reasonRequired: false, dateLabel: null, needsRoom: false },
  DISCHARGED: { title: 'Discharge this resident', button: 'Discharge', tone: 'danger', intro: 'Their room is released and the record is kept.', reasonLabel: 'Why are they leaving?', reasonRequired: true, dateLabel: 'Date they left', needsRoom: false },
  DECEASED: { title: 'Record a death', button: 'Record a death', tone: 'danger', intro: 'Their room is released and the record is kept. Take care to be sure this is correct.', reasonLabel: 'Notes (optional)', reasonRequired: false, dateLabel: 'Date of death', needsRoom: false },
  DECLINED: { title: 'Decline this place', button: 'Decline', tone: 'danger', intro: 'Use this when the place is not going ahead, whoever decided.', reasonLabel: 'Why is the place not going ahead?', reasonRequired: true, dateLabel: null, needsRoom: false },
};

/** The button on the detail page for each status someone can move to. */
export const TRANSITION_BUTTON_LABELS: Record<ResidentStatus, string> = {
  ENQUIRY: 'Back to enquiry',
  ASSESSMENT: 'Start assessment',
  OFFERED: 'Offer a place',
  ADMITTED: 'Admit',
  ON_LEAVE: 'Record leave',
  IN_HOSPITAL: 'Record hospital stay',
  DISCHARGED: 'Discharge',
  DECEASED: 'Record a death',
  DECLINED: 'Decline the place',
};

/** Returning from leave or hospital is admitting again, but without the room and date questions. */
export const RETURN_BUTTON_LABEL = 'Back from leave or hospital';

/** How a recorded change to a room reads in its history. */
export const ROOM_CHANGE_LABELS: Record<string, string> = {
  'room.created': 'Room added',
  'room.updated': 'Room details changed',
  'room.removed': 'Room removed',
};

/** Admission checks that are an assessment: the one that opens, ready to fill in, when the row is chosen. */
export const READINESS_ASSESSMENT_LAUNCH: Partial<Record<ReadinessItem['key'], AssessmentType>> = {
  preAdmissionAssessment: 'PRE_ADMISSION',
  mentalCapacity: 'MENTAL_CAPACITY',
};

/** Admission checks put right on the resident's own page: the part of it that opens or scrolls into view. */
export const READINESS_PROFILE_FOCUS: Partial<Record<ReadinessItem['key'], 'contacts' | 'profile'>> = {
  nextOfKin: 'contacts',
  generalPractitioner: 'profile',
  supportingDocument: 'profile',
};

/** What the access history card lists: changes only, or also every time someone opened the record. */
export const ACCESS_HISTORY_VIEWS = [
  { value: 'changes', label: 'Changes only' },
  { value: 'all', label: 'Every time it was opened' },
];

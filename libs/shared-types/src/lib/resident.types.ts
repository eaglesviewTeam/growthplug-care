export const RESIDENT_STATUSES = ['ENQUIRY', 'ASSESSMENT', 'OFFERED', 'ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL', 'DISCHARGED', 'DECEASED', 'DECLINED'] as const;
export type ResidentStatus = (typeof RESIDENT_STATUSES)[number];

export const RESIDENT_STATUS_LABELS: Record<ResidentStatus, string> = {
  ENQUIRY: 'Enquiry',
  ASSESSMENT: 'Assessment',
  OFFERED: 'Place offered',
  ADMITTED: 'Admitted',
  ON_LEAVE: 'On leave',
  IN_HOSPITAL: 'In hospital',
  DISCHARGED: 'Discharged',
  DECEASED: 'Deceased',
  DECLINED: 'Declined',
};

/** The steps of an admission, in order, as shown on the stepper. */
export const ADMISSION_STEPS = ['ENQUIRY', 'ASSESSMENT', 'OFFERED', 'ADMITTED'] as const;

/** Statuses where the person lives in the home, so their bed is in use. */
export const OCCUPYING_RESIDENT_STATUSES: ResidentStatus[] = ['ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'];
/** Statuses where an admission is still being arranged. */
export const PENDING_RESIDENT_STATUSES: ResidentStatus[] = ['ENQUIRY', 'ASSESSMENT', 'OFFERED'];
export const CLOSED_RESIDENT_STATUSES: ResidentStatus[] = ['DISCHARGED', 'DECEASED', 'DECLINED'];

export const RESIDENT_RESUSCITATION_STATUSES = ['NOT_RECORDED', 'FOR_RESUSCITATION', 'DNACPR_IN_PLACE'] as const;
export type ResidentResuscitationStatus = (typeof RESIDENT_RESUSCITATION_STATUSES)[number];
export const RESIDENT_RESUSCITATION_LABELS: Record<ResidentResuscitationStatus, string> = {
  NOT_RECORDED: 'Not recorded',
  FOR_RESUSCITATION: 'For resuscitation',
  DNACPR_IN_PLACE: 'DNACPR in place',
};

export const ROOM_STATUSES = ['AVAILABLE', 'OCCUPIED', 'RESERVED', 'OUT_OF_SERVICE'] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];
export const ROOM_STATUS_LABELS: Record<RoomStatus, string> = {
  AVAILABLE: 'Available',
  OCCUPIED: 'Occupied',
  RESERVED: 'Reserved',
  OUT_OF_SERVICE: 'Out of service',
};
/** The only room statuses a person sets by hand. The others follow from who lives in the room. */
export const MANUAL_ROOM_STATUSES: RoomStatus[] = ['AVAILABLE', 'OUT_OF_SERVICE'];

export const ROOM_TYPES = ['Single', 'Single en-suite', 'Shared', 'Nursing', 'Dementia suite'] as const;

export const RESIDENT_ENTRY_CATEGORIES = ['General', 'Family contact', 'Health', 'Preferences', 'Property', 'Other'] as const;
export type ResidentEntryCategory = (typeof RESIDENT_ENTRY_CATEGORIES)[number];

export const RESIDENT_FUNDING_TYPES = ['Self-funded', 'Local authority', 'NHS continuing healthcare', 'Joint funded', 'Other'] as const;

export const POWER_OF_ATTORNEY_TYPES = ['Health and welfare', 'Property and financial affairs', 'Both'] as const;

/** What a person is allowed to do to an admission, decided by the server and shown by the screen. */
export type AdmissionTransitionKind = 'ADVANCE' | 'ADMIT' | 'RETURN' | 'LEAVE' | 'HOSPITAL' | 'DECLINE' | 'DISCHARGE' | 'DECEASED';

export interface ResidentSummary {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  firstName: string;
  lastName: string;
  preferredName: string | null;
  displayName: string;
  status: ResidentStatus;
  dateOfBirth: string | null;
  ageYears: number | null;
  roomId: string | null;
  roomName: string | null;
  admissionDate: string | null;
  keyWorkerId: string | null;
  keyWorkerName: string | null;
  hasAllergies: boolean;
  resuscitationStatus: ResidentResuscitationStatus;
  dolsInPlace: boolean;
  dolsExpiry: string | null;
  /** True when a DoLS authorisation ends within 30 days or has already ended. */
  dolsExpiringSoon: boolean;
  hasEmergencyContact: boolean;
  /** The evidence file holding their photo, when one has been added. */
  photoEvidenceId: string | null;
}

export interface ResidentContactView {
  id: string;
  name: string;
  relationship: string | null;
  phone: string | null;
  email: string | null;
  isNextOfKin: boolean;
  isEmergencyContact: boolean;
  hasLastingPowerOfAttorney: boolean;
  powerOfAttorneyType: string | null;
  notes: string | null;
}

export interface ResidentAllocationView {
  id: string;
  roomId: string;
  roomName: string;
  fromDate: string;
  toDate: string | null;
  reason: string | null;
}

export interface ResidentEntryView {
  id: string;
  category: string;
  body: string;
  authorName: string;
  occurredAt: string;
  isConfidential: boolean;
}

export interface ResidentAccessEntryView {
  id: string;
  userName: string;
  action: string;
  detail: string | null;
  createdAt: string;
}

export interface ReadinessItem {
  key: 'preAdmissionAssessment' | 'nextOfKin' | 'generalPractitioner' | 'mentalCapacity' | 'supportingDocument';
  label: string;
  met: boolean;
}

/** The checks to pass before a person can be admitted. */
export interface ResidentReadiness {
  items: ReadinessItem[];
  ready: boolean;
}

export interface ResidentDetail extends ResidentSummary {
  gender: string | null;
  /** The full number, only for people who may edit the record. */
  nhsNumber: string | null;
  /** Always present when a number is held: only the last four digits show. */
  nhsNumberMasked: string | null;
  enquiryDate: string | null;
  dischargeDate: string | null;
  dischargeReason: string | null;
  fundingType: string | null;
  previousAddress: string | null;
  gpName: string | null;
  gpPractice: string | null;
  gpPhone: string | null;
  allergies: string[];
  medicalConditions: string | null;
  mobility: string | null;
  communicationNeeds: string | null;
  religion: string | null;
  culturalNeeds: string | null;
  lackOfCapacity: boolean;
  notes: string | null;
  contacts: ResidentContactView[];
  allocations: ResidentAllocationView[];
  readiness: ResidentReadiness;
  allowedTransitions: ResidentStatus[];
  permissions: {
    canEdit: boolean;
    canAssign: boolean;
    canClose: boolean;
    canSeeAccessHistory: boolean;
  };
}

export interface RoomOccupantView {
  residentId: string;
  displayName: string;
  status: ResidentStatus;
  /** The newest photo of this person, so a room card can show a face. */
  photoEvidenceId?: string | null;
}

/** One stay in a room. A stay with no end date is still going. */
export interface RoomStayView {
  residentId: string;
  displayName: string;
  from: string;
  to: string | null;
  days: number;
  reason: string | null;
}

/** One recorded change to a room, from the audit log. */
export interface RoomChangeView {
  action: string;
  byName: string;
  at: string;
}

/** Who has lived in a room, for how long, and what has been changed about it. */
export interface RoomHistoryView {
  roomId: string;
  roomName: string;
  stays: RoomStayView[];
  changes: RoomChangeView[];
}

export interface RoomView {
  id: string;
  careHomeId: string;
  careHomeName: string;
  name: string;
  floor: string | null;
  roomType: string;
  capacity: number;
  status: RoomStatus;
  notes: string | null;
  occupants: RoomOccupantView[];
  /** Names are kept out of the list when someone only reserved the room. */
  reservedFor: RoomOccupantView[];
}

export interface OccupancyRow {
  careHomeId: string;
  careHomeName: string;
  beds: number;
  occupied: number;
  reserved: number;
  available: number;
  outOfService: number;
  occupancyPercent: number;
}

export interface ResidentStats {
  admitted: number;
  enquiries: number;
  occupancyPercent: number;
  availableBeds: number;
  dolsExpiringSoon: number;
  capacityTotal: number;
}

export interface ResidentCreated {
  id: string;
  reference: string;
}

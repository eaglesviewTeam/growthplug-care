/** A resident row with the relations the summary needs. */
export interface ResidentSummaryRow {
  id: string;
  reference: string;
  careHomeId: string;
  firstName: string;
  lastName: string;
  preferredName: string | null;
  status: string;
  dateOfBirth: Date | null;
  roomId: string | null;
  admissionDate: Date | null;
  keyWorkerId: string | null;
  allergies: string[];
  resuscitationStatus: string;
  dolsInPlace: boolean;
  dolsExpiry: Date | null;
  careHome: { name: string };
  room: { name: string } | null;
  contacts: Array<{ isEmergencyContact: boolean }>;
}

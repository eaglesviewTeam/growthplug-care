/** One home link as typed in the form, before it is saved. */
export interface CareHomeLinkInput {
  label: string;
  url: string;
}

/** What the add-a-note line under the CQC inspection buddy collects. */
export interface BuddyNoteForm {
  occurredOn: string;
  channel: string;
  note: string;
}

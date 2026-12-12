import { ACCEPTED_FILE_TYPES } from './compliance';

export const PHOTO_FILE_TYPES = 'image/*';
export const EVIDENCE_FILE_TYPES = `${ACCEPTED_FILE_TYPES}`;
/** How long to wait for the device to say where it is before the photo is kept without a location. */
export const LOCATION_TIMEOUT_MS = 6000;
export const RESIDENT_PHOTO_CATEGORY = 'Photo';
/** Evidence a carer adds to the care they record, such as a photo of a wound or a signed chart. */
export const CARE_RECORD_LINK = 'CareRecord';
export const STAFF_FORM_LINK = 'StaffForm';

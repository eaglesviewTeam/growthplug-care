import { ACKNOWLEDGEMENT_METHODS, ANSWER_LABELS, COMPLIMENT_NATURES, DUTY_OF_CANDOUR_ANSWERS, FEEDBACK_CHANNELS, FEEDBACK_PROVIDER_TYPES, NOTIFIABLE_ANSWERS, RESOLVED_ANSWERS } from '@growthplug-care/shared-types';

const plain = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
const answered = (values: readonly string[]) => values.map((value) => ({ value, label: ANSWER_LABELS[value] ?? value }));

export const FEEDBACK_PROVIDER_OPTIONS = plain(FEEDBACK_PROVIDER_TYPES);
export const FEEDBACK_CHANNEL_OPTIONS = plain(FEEDBACK_CHANNELS);
export const COMPLIMENT_NATURE_OPTIONS = plain(COMPLIMENT_NATURES);
export const ACKNOWLEDGEMENT_METHOD_OPTIONS = plain(ACKNOWLEDGEMENT_METHODS);
export const DUTY_OF_CANDOUR_OPTIONS = answered(DUTY_OF_CANDOUR_ANSWERS);
export const NOTIFIABLE_OPTIONS = answered(NOTIFIABLE_ANSWERS);
export const RESOLVED_OPTIONS = answered(RESOLVED_ANSWERS);
export const YES_NO_OPTIONS = [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }];

/** Turns a Yes / No choice into what the API expects; an empty choice is left out. */
export const yesNo = (value: string): boolean | undefined => (value === '' ? undefined : value === 'true');

import { services } from './api';

export const PERSON_PHOTO_CHANGED = 'person-photo-changed';

const photos = new Map<string, Promise<string | null>>();

/** One request per person, however many rows show them. Resolves to a local image address, or null when they have no photo. */
export function personPhoto(userId: string): Promise<string | null> {
  let found = photos.get(userId);
  if (!found) {
    found = services.users.avatar(userId).then((blob) => (blob.size ? URL.createObjectURL(blob) : null)).catch(() => null);
    photos.set(userId, found);
  }
  return found;
}

/** Forget a person's photo after it changes, so the next look fetches the new one. */
export function forgetPersonPhoto(userId: string) {
  photos.delete(userId);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PERSON_PHOTO_CHANGED, { detail: userId }));
}

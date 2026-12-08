import { formatMinutes } from '@growthplug-care/shared-types';
import { LOCATION_TIMEOUT_MS, PHONE_MEDIA_QUERY } from '../constants/rota';

/** How the person is clocking, with their position only when the home checks it. A refused position still clocks. */
export async function clockingDetails(withLocation: boolean): Promise<Record<string, unknown>> {
  const method = window.matchMedia(PHONE_MEDIA_QUERY).matches ? 'MOBILE' : 'WEB';
  if (!withLocation || !navigator.geolocation) return { method };
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ method, latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => resolve({ method }),
      { enableHighAccuracy: true, timeout: LOCATION_TIMEOUT_MS },
    );
  });
}

export const clockTime = (value: string | null) => (value ? new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—');

export const hoursText = (minutes: number | null) => (minutes === null ? '—' : formatMinutes(minutes));

/** A value for a date-and-time field, in the browser's own time. */
export const toLocalInput = (value: string) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

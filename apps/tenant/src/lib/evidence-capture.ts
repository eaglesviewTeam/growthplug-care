import { CARE_RECORD_LINK, LOCATION_TIMEOUT_MS, STAFF_FORM_LINK } from '../constants/evidence-capture';
import type { StagedEvidence, UploadStagedTarget } from '../interfaces/evidence-capture.interface';
import { services } from './api';

/** Where the device is now, or nothing if the person declines or the device cannot say. */
export function currentLocation(): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => resolve(null),
      { timeout: LOCATION_TIMEOUT_MS, maximumAge: 60_000 },
    );
  });
}

/** Stamps a file with the time, and with the place for a photo taken now. */
export async function stageEvidence(file: File, fromCamera: boolean): Promise<StagedEvidence> {
  const where = fromCamera ? await currentLocation() : null;
  return { key: `${file.name}-${file.size}-${Date.now()}`, file, fromCamera, capturedAt: new Date().toISOString(), latitude: where?.latitude ?? null, longitude: where?.longitude ?? null };
}

/** Sends staged files against the record they belong to, once that record exists. Returns how many failed. */
export async function uploadStagedEvidence(items: StagedEvidence[], target: UploadStagedTarget): Promise<number> {
  let failed = 0;
  for (const item of items) {
    const form = new FormData();
    form.append('title', (target.title ?? item.file.name.replace(/\.[^.]+$/, '')).slice(0, 150) || 'Evidence');
    form.append('linkedEntityType', target.linkedEntityType);
    form.append('linkedEntityId', target.linkedEntityId);
    if (target.category) form.append('category', target.category);
    if (target.careHomeId) form.append('careHomeId', target.careHomeId);
    form.append('source', item.fromCamera ? 'Photo taken in app' : 'Upload');
    form.append('capturedAt', item.capturedAt);
    if (item.latitude !== null && item.longitude !== null) {
      form.append('latitude', String(item.latitude));
      form.append('longitude', String(item.longitude));
    }
    form.append('file', item.file);
    try {
      await services.evidence.upload(form);
    } catch {
      failed += 1;
    }
  }
  return failed;
}

/** Evidence recorded alongside care for a resident. */
export const careRecordTarget = (residentId: string, title?: string): UploadStagedTarget => ({ linkedEntityType: CARE_RECORD_LINK, linkedEntityId: residentId, category: 'Care evidence', title });

export const staffFormTarget = (responseId: string, title?: string): UploadStagedTarget => ({ linkedEntityType: STAFF_FORM_LINK, linkedEntityId: responseId, category: 'Form evidence', title });

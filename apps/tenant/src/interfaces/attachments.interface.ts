import type { EvidenceView } from '@growthplug-care/shared-types';

/** Files and links chosen while a record is still being filled in, saved with it once it exists. */
export interface StagedAttachments {
  uploads: File[];
  connected: EvidenceView[];
  urls: Array<{ title: string; url: string }>;
}

export const EMPTY_STAGED_ATTACHMENTS: StagedAttachments = { uploads: [], connected: [], urls: [] };

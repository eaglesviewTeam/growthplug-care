/** A file chosen or photographed on the device but not yet sent, with when and where it was taken. */
export interface StagedEvidence {
  key: string;
  file: File;
  fromCamera: boolean;
  capturedAt: string;
  latitude: number | null;
  longitude: number | null;
}

export interface EvidenceCaptureProps {
  label?: string;
  items: StagedEvidence[];
  onChange: (items: StagedEvidence[]) => void;
  /** Only photographs are accepted, for example a resident's passport photo. */
  photoOnly?: boolean;
  /** Only one file may be held at a time. */
  single?: boolean;
  disabled?: boolean;
}

export interface UploadStagedTarget {
  linkedEntityType: string;
  linkedEntityId: string;
  category?: string;
  title?: string;
  careHomeId?: string;
}

export interface ResidentAvatarProps {
  name: string;
  photoEvidenceId: string | null;
  size?: number;
}

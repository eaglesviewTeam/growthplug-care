import type { EvidenceRegisterRow } from '@growthplug-care/shared-types';

export interface AddEvidenceDialogProps {
  open: boolean;
  /** The care home picked in the header, chosen by default. */
  defaultCareHomeId: string;
  onClose: () => void;
  onAdded: () => void;
}

export interface EvidenceLinksDialogProps {
  evidence: EvidenceRegisterRow | null;
  onClose: () => void;
  onChanged: (evidence: EvidenceRegisterRow) => void;
}

/** The fields of an uploaded piece of evidence while it is being filled in. */
export interface EvidenceUploadForm {
  title: string;
  category: string;
  careHomeIds: string[];
  allHomes: boolean;
  source: string;
  domains: string[];
  evidenceDate: string;
  expiryDate: string;
  description: string;
}

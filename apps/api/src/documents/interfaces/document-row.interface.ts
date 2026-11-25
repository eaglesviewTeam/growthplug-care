import type { DocumentConfidentiality, DocumentStatus } from '@growthplug-care/shared-types';

/** The columns of a document the access and lifecycle rules read. */
export interface DocumentAccessSubject {
  careHomeId: string | null;
  ownerId: string;
  confidentiality: DocumentConfidentiality;
}

/** What a person needs to be matched against an audience. */
export interface AcknowledgementCandidate {
  userId: string;
  jobTitle: string | null;
  departmentId: string | null;
  roleKeys: string[];
  careHomeIds: string[];
  reportingManagerId: string | null;
}

export interface VersionStateSubject {
  status: DocumentStatus;
  submittedById: string | null;
}

/** What publishing needs to know to ask people to acknowledge a version. */
export interface AcknowledgementSubject {
  id: string;
  organisationId: string;
  reference: string;
  title: string;
  careHomeId: string | null;
  audience: unknown;
  acknowledgementDueDays: number;
}

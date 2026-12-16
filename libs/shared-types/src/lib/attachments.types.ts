import type { EvidenceView } from './platform-services.types';

/** A file on a record: uploaded to it directly, or connected from the Evidence Management register. */
export interface AttachedFileView extends EvidenceView {
  /** UPLOADED files belong to the record; LINKED files live in Evidence Management and are only connected. */
  attachedHow: 'UPLOADED' | 'LINKED';
}

export interface LinkedUrlView {
  id: string;
  title: string;
  url: string;
  createdAt: string;
  createdByName: string | null;
}

/** Everything that backs up one record: files, connected files and web links. */
export interface AttachmentsView {
  files: AttachedFileView[];
  urls: LinkedUrlView[];
}

/** One change on a record's trail: who, when, what. */
export interface AuditTrailEntry {
  id: string;
  at: string;
  actorName: string;
  action: string;
  summary: string;
  /** Field by field, before and after, where the change was a edit. */
  changes: Array<{ field: string; from: string | null; to: string | null }>;
}

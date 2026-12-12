import type { TaskStatus, TaskType, VerificationStatus } from './enums.types';

export interface TaskView {
  id: string;
  reference: string;
  type: TaskType;
  title: string;
  description: string | null;
  careHomeId: string | null;
  careHomeName: string | null;
  sourceType: string | null;
  sourceId: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  status: TaskStatus;
  dueDate: string | null;
  isOverdue: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface NotificationView {
  id: string;
  type: string;
  /** One of NOTIFICATION_CATEGORIES; worked out from the type. */
  category: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface EvidenceView {
  id: string;
  careHomeId: string | null;
  title: string;
  category: string | null;
  description: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  linkedEntityType: string | null;
  linkedEntityId: string | null;
  uploadedById: string;
  uploadedByName: string | null;
  evidenceDate: string | null;
  validFrom: string | null;
  expiryDate: string | null;
  verificationStatus: VerificationStatus;
  verifiedByName: string | null;
  verifiedAt: string | null;
  /** When and where a photo was taken on the device. */
  capturedAt: string | null;
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
}

export interface AuditLogView {
  id: string;
  actorId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  careHomeId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface ActivityView {
  id: string;
  kind: 'COMMENT' | 'STATUS_CHANGE' | 'SYSTEM';
  body: string;
  authorName: string | null;
  createdAt: string;
}

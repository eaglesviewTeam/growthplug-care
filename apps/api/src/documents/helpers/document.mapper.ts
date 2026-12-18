import type { Audience, DocumentConfidentiality, DocumentDetail, DocumentKind, DocumentPermissions, DocumentStatus, DocumentSummary, DocumentVersionView, RequestUser } from '@growthplug-care/shared-types';
import { dateState } from './document-lifecycle.helper';

/** The relations every summary needs. */
export const DOCUMENT_INCLUDE = {
  category: { select: { name: true } },
  careHome: { select: { name: true } },
  owner: { select: { displayName: true } },
  versions: { orderBy: { versionNumber: 'desc' as const } },
} as const;

interface VersionRow {
  id: string;
  versionNumber: number;
  versionLabel: string;
  status: DocumentStatus;
  changeSummary: string | null;
  evidenceId: string | null;
  fileName: string | null;
  mimeType: string | null;
  effectiveDate: Date | null;
  reviewDate: Date | null;
  expiryDate: Date | null;
  submittedById: string | null;
  submittedAt: Date | null;
  approvedById: string | null;
  approvedAt: Date | null;
  decisionComments: string | null;
  publishedById: string | null;
  publishedAt: Date | null;
  supersededAt: Date | null;
  createdById: string;
  createdAt: Date;
}

export interface DocumentRow {
  id: string;
  reference: string;
  title: string;
  description: string | null;
  kind: DocumentKind;
  categoryId: string;
  careHomeId: string | null;
  ownerId: string;
  confidentiality: DocumentConfidentiality;
  status: DocumentStatus;
  currentVersionId: string | null;
  reviewFrequencyMonths: number | null;
  requiresAcknowledgement: boolean;
  mustReadToEnd: boolean;
  audience: unknown;
  acknowledgementDueDays: number;
  updatedAt: Date;
  category: { name: string };
  careHome: { name: string } | null;
  owner: { displayName: string };
  versions: VersionRow[];
}

const iso = (date: Date | null) => date?.toISOString() ?? null;

export function toVersionView(row: VersionRow, names: Map<string, string>): DocumentVersionView {
  return {
    id: row.id,
    versionNumber: row.versionNumber,
    versionLabel: row.versionLabel,
    status: row.status as DocumentStatus,
    changeSummary: row.changeSummary,
    fileName: row.fileName,
    mimeType: row.mimeType,
    hasFile: !!row.evidenceId,
    effectiveDate: iso(row.effectiveDate),
    reviewDate: iso(row.reviewDate),
    expiryDate: iso(row.expiryDate),
    submittedByName: row.submittedById ? (names.get(row.submittedById) ?? null) : null,
    submittedAt: iso(row.submittedAt),
    approvedByName: row.approvedById ? (names.get(row.approvedById) ?? null) : null,
    approvedAt: iso(row.approvedAt),
    decisionComments: row.decisionComments,
    publishedByName: row.publishedById ? (names.get(row.publishedById) ?? null) : null,
    publishedAt: iso(row.publishedAt),
    supersededAt: iso(row.supersededAt),
    createdByName: names.get(row.createdById) ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** The version people should read: the current published one, otherwise the newest. */
function shownVersion(row: DocumentRow): VersionRow | undefined {
  return row.versions.find((version) => version.id === row.currentVersionId) ?? row.versions[0];
}

export function toDocumentSummary(row: DocumentRow, today: Date, acknowledgementPercent: number | null): DocumentSummary {
  const shown = shownVersion(row);
  const live = row.versions.find((version) => version.id === row.currentVersionId);
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    kind: row.kind as DocumentKind,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome?.name ?? null,
    ownerId: row.ownerId,
    ownerName: row.owner.displayName,
    confidentiality: row.confidentiality as DocumentConfidentiality,
    status: row.status as DocumentStatus,
    currentVersionLabel: live?.versionLabel ?? null,
    latestVersionLabel: row.versions[0]?.versionLabel ?? null,
    effectiveDate: iso(shown?.effectiveDate ?? null),
    reviewDate: iso(shown?.reviewDate ?? null),
    expiryDate: iso(shown?.expiryDate ?? null),
    reviewState: live ? dateState(live.reviewDate, today) : 'NONE',
    expiryState: live ? dateState(live.expiryDate, today) : 'NONE',
    requiresAcknowledgement: row.requiresAcknowledgement,
    mustReadToEnd: row.mustReadToEnd,
    acknowledgementPercent,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toDocumentDetail(row: DocumentRow, today: Date, acknowledgementPercent: number | null, names: Map<string, string>, permissions: DocumentPermissions): DocumentDetail {
  return {
    ...toDocumentSummary(row, today, acknowledgementPercent),
    description: row.description,
    reviewFrequencyMonths: row.reviewFrequencyMonths,
    acknowledgementDueDays: row.acknowledgementDueDays,
    audience: (row.audience ?? {}) as Audience,
    currentVersionId: row.currentVersionId,
    versions: row.versions.map((version) => toVersionView(version, names)),
    permissions,
  };
}

/** Everyone named on any version, so names can be looked up once. */
export function versionPeople(row: DocumentRow): string[] {
  return row.versions.flatMap((version) => [version.createdById, version.submittedById, version.approvedById, version.publishedById].filter((id): id is string => !!id));
}

export function permissionsFor(user: RequestUser, row: { careHomeId: string | null; ownerId: string }, has: (key: string) => boolean): DocumentPermissions {
  const owner = row.ownerId === user.id;
  return {
    canEdit: has('document:edit') || owner,
    canSubmit: has('document:submit') || owner,
    canApprove: has('document:approve'),
    canReject: has('document:reject'),
    canPublish: has('document:publish'),
    canArchive: has('document:archive'),
    canExport: has('document:export'),
    canSeeDownloads: owner || has('document:export'),
  };
}

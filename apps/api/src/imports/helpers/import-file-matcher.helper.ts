export interface AttachDocument {
  documentId: string;
  versionId: string;
  reference: string;
  title: string;
  careHomeId: string | null;
  /** The file name recorded when the document was imported. */
  fileName: string | null;
  hasFile: boolean;
}

export interface AttachMatch {
  uploadIndex: number;
  document: AttachDocument;
}

export interface MatchOutcome {
  /** Files to attach: the document has no file yet. */
  matches: AttachMatch[];
  /** Files that match a document that already has one. These are never replaced. */
  alreadyHadFile: AttachMatch[];
  /** Files that match no imported document. */
  unmatchedUploads: number[];
  /** Files whose name repeats an earlier upload in the same batch; only the first is used. */
  repeatedUploads: number[];
}

/** The part of a name after any folder, in a form where "Policy.PDF" and "policy.pdf" are the same. */
export function normaliseFileName(name: string): string {
  const base = name.replace(/\\/g, '/').split('/').pop() ?? '';
  return base.normalize('NFC').trim().toLowerCase();
}

/**
 * Pairs uploaded files with imported documents by file name, ignoring case and folders. Several documents that
 * name the same file all get it. A document that already has a file is reported and left alone.
 */
export function matchUploads(uploads: Array<{ name: string }>, documents: AttachDocument[]): MatchOutcome {
  const byName = new Map<string, AttachDocument[]>();
  for (const document of documents) {
    const key = document.fileName ? normaliseFileName(document.fileName) : '';
    if (key) byName.set(key, [...(byName.get(key) ?? []), document]);
  }
  const outcome: MatchOutcome = { matches: [], alreadyHadFile: [], unmatchedUploads: [], repeatedUploads: [] };
  const seen = new Set<string>();
  uploads.forEach((upload, uploadIndex) => {
    const key = normaliseFileName(upload.name);
    if (seen.has(key)) {
      outcome.repeatedUploads.push(uploadIndex);
      return;
    }
    seen.add(key);
    const candidates = byName.get(key);
    if (!candidates?.length) {
      outcome.unmatchedUploads.push(uploadIndex);
      return;
    }
    for (const document of candidates) (document.hasFile ? outcome.alreadyHadFile : outcome.matches).push({ uploadIndex, document });
  });
  return outcome;
}

export interface ReporterFields {
  isConfidential: boolean;
  reporterId: string;
  reporterName: string;
}

export interface ReporterView {
  reporterId: string | null;
  reporterName: string | null;
  reporterHidden: boolean;
}

/** Who raised a confidential concern is shown only to people who may assign it. */
export function reporterView(row: ReporterFields, canSeeReporter: boolean): ReporterView {
  if (row.isConfidential && !canSeeReporter) return { reporterId: null, reporterName: null, reporterHidden: true };
  return { reporterId: row.reporterId, reporterName: row.reporterName, reporterHidden: false };
}

/** An entry written by a confidential reporter must not give them away through the conversation. */
export function visibleAuthorName(entry: { authorId: string | null; authorName: string | null }, reporter: Pick<ReporterFields, 'isConfidential' | 'reporterId'>, canSeeReporter: boolean): string | null {
  if (reporter.isConfidential && !canSeeReporter && entry.authorId && entry.authorId === reporter.reporterId) return 'The person who raised the concern';
  return entry.authorName;
}

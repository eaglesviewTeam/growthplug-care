import { matchUploads, normaliseFileName, type AttachDocument } from './import-file-matcher.helper';

const document = (id: string, fileName: string | null, hasFile = false): AttachDocument => ({ documentId: id, versionId: `v-${id}`, reference: `DOC-${id}`, title: `Doc ${id}`, careHomeId: null, fileName, hasFile });

describe('matching uploaded files to imported documents', () => {
  it('ignores case, folders and spacing', () => {
    expect(normaliseFileName('  C:\\Policies\\Medication-Policy V2.PDF ')).toBe('medication-policy v2.pdf');
    const outcome = matchUploads([{ name: 'folder/MEDICATION-POLICY V2.pdf' }], [document('1', 'medication-policy v2.PDF')]);
    expect(outcome.matches.map((match) => match.document.documentId)).toEqual(['1']);
    expect(outcome.unmatchedUploads).toEqual([]);
  });

  it('reports files that match nothing, and documents with no file name are never matched', () => {
    const outcome = matchUploads([{ name: 'mystery.pdf' }, { name: 'blank.pdf' }], [document('1', null), document('2', '   ')]);
    expect(outcome.matches).toEqual([]);
    expect(outcome.unmatchedUploads).toEqual([0, 1]);
  });

  it('never replaces a file a document already has', () => {
    const outcome = matchUploads([{ name: 'a.pdf' }], [document('1', 'a.pdf', true)]);
    expect(outcome.matches).toEqual([]);
    expect(outcome.alreadyHadFile.map((match) => match.document.documentId)).toEqual(['1']);
  });

  it('gives one file to every document that names it, but uses a repeated upload only once', () => {
    const outcome = matchUploads([{ name: 'shared.pdf' }, { name: 'SHARED.pdf' }], [document('1', 'shared.pdf'), document('2', 'Shared.pdf'), document('3', 'other.pdf')]);
    expect(outcome.matches.map((match) => [match.uploadIndex, match.document.documentId])).toEqual([[0, '1'], [0, '2']]);
    expect(outcome.repeatedUploads).toEqual([1]);
  });
});

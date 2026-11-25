import { reporterView, visibleAuthorName } from './safeguarding-confidentiality.helper';

const open = { isConfidential: false, reporterId: 'u1', reporterName: 'Priya Nair' };
const secret = { ...open, isConfidential: true };

describe('safeguarding confidentiality', () => {
  it('shows the reporter of an ordinary report', () => {
    expect(reporterView(open, false)).toEqual({ reporterId: 'u1', reporterName: 'Priya Nair', reporterHidden: false });
  });

  it('hides a confidential reporter from people who cannot assign cases', () => {
    const view = reporterView(secret, false);
    expect(view).toEqual({ reporterId: null, reporterName: null, reporterHidden: true });
    expect(JSON.stringify(view)).not.toContain('Priya');
  });

  it('shows a confidential reporter to people who can assign cases', () => {
    expect(reporterView(secret, true).reporterName).toBe('Priya Nair');
  });

  it('keeps the reporter out of the conversation', () => {
    const entry = { authorId: 'u1', authorName: 'Priya Nair' };
    expect(visibleAuthorName(entry, secret, false)).not.toContain('Priya');
    expect(visibleAuthorName(entry, secret, true)).toBe('Priya Nair');
    expect(visibleAuthorName({ authorId: 'u2', authorName: 'David Okafor' }, secret, false)).toBe('David Okafor');
    expect(visibleAuthorName(entry, open, false)).toBe('Priya Nair');
  });
});

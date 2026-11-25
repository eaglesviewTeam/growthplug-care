import type { AcknowledgementCandidate } from '../interfaces/document-row.interface';
import { completionPercent, homeForRecipient, resolveRecipients } from './acknowledgement-audience.helper';

const person = (userId: string, overrides: Partial<AcknowledgementCandidate> = {}): AcknowledgementCandidate => ({
  userId,
  jobTitle: 'Care Assistant',
  departmentId: null,
  roleKeys: ['staff_member'],
  careHomeIds: ['home-1'],
  reportingManagerId: null,
  ...overrides,
});
const people = [person('a'), person('b', { careHomeIds: ['home-2'], jobTitle: 'Cook' }), person('c', { careHomeIds: ['home-1', 'home-2'], jobTitle: 'Nurse' })];

describe('resolveRecipients', () => {
  it('asks nobody for an organisation-wide document with an empty audience', () => {
    expect(resolveRecipients({ careHomeId: null, audience: {} }, people)).toEqual([]);
    expect(resolveRecipients({ careHomeId: null, audience: null }, people)).toEqual([]);
  });
  it('asks everyone for allStaff', () => {
    expect(resolveRecipients({ careHomeId: null, audience: { allStaff: true } }, people)).toHaveLength(3);
  });
  it('matches a named audience on the organisation-wide document', () => {
    expect(resolveRecipients({ careHomeId: null, audience: { jobTitles: ['cook'] } }, people).map((entry) => entry.userId)).toEqual(['b']);
  });
  it('asks everyone in the home for a home document with an empty audience', () => {
    expect(resolveRecipients({ careHomeId: 'home-1', audience: {} }, people).map((entry) => entry.userId)).toEqual(['a', 'c']);
  });
  it('narrows a named audience to the home of the document', () => {
    expect(resolveRecipients({ careHomeId: 'home-2', audience: { jobTitles: ['Nurse'] } }, people).map((entry) => entry.userId)).toEqual(['c']);
  });
});

describe('homeForRecipient and completionPercent', () => {
  it('uses the document home, then the first home of the person', () => {
    expect(homeForRecipient({ careHomeId: 'home-9' }, person('a'))).toBe('home-9');
    expect(homeForRecipient({ careHomeId: null }, person('a'))).toBe('home-1');
  });
  it('rounds and returns null with nobody asked', () => {
    expect(completionPercent(1, 3)).toBe(33);
    expect(completionPercent(0, 0)).toBeNull();
  });
});

import type { ResolvedAccess } from '@growthplug-care/shared-types';
import { canOpenAsRecipient, canReadDocument, canSeeDownloadHistory, documentVisibilityWhere } from './document-access.helper';

const access = (organisation: string[], homes: Record<string, string[]> = {}): ResolvedAccess => ({ organisation: organisation as never, homes: homes as never, allHomeIds: ['home-1', 'home-2'] });
const document = (overrides: Partial<{ careHomeId: string | null; ownerId: string; confidentiality: 'GENERAL' | 'RESTRICTED' | 'CONFIDENTIAL' }> = {}) => ({ careHomeId: 'home-1', ownerId: 'owner', confidentiality: 'GENERAL' as const, ...overrides });

describe('canReadDocument', () => {
  it('needs document:view for the home', () => {
    expect(canReadDocument(access([]), 'u', document())).toBe(false);
    expect(canReadDocument(access([], { 'home-2': ['document:view'] }), 'u', document())).toBe(false);
    expect(canReadDocument(access([], { 'home-1': ['document:view'] }), 'u', document())).toBe(true);
  });
  it('lets a home-only viewer read an organisation-wide general document', () => {
    expect(canReadDocument(access([], { 'home-1': ['document:view'] }), 'u', document({ careHomeId: null }))).toBe(true);
  });
  it('limits restricted documents to editors and the owner', () => {
    const viewer = access(['document:view']);
    expect(canReadDocument(viewer, 'u', document({ confidentiality: 'RESTRICTED' }))).toBe(false);
    expect(canReadDocument(access(['document:view', 'document:edit']), 'u', document({ confidentiality: 'RESTRICTED' }))).toBe(true);
    expect(canReadDocument(viewer, 'owner', document({ confidentiality: 'RESTRICTED' }))).toBe(true);
  });
  it('limits confidential documents to approvers, configurers and the owner', () => {
    expect(canReadDocument(access(['document:view', 'document:edit']), 'u', document({ confidentiality: 'CONFIDENTIAL' }))).toBe(false);
    expect(canReadDocument(access(['document:view', 'document:approve']), 'u', document({ confidentiality: 'CONFIDENTIAL' }))).toBe(true);
    expect(canReadDocument(access(['document:view', 'document:configure']), 'u', document({ confidentiality: 'CONFIDENTIAL' }))).toBe(true);
    expect(canReadDocument(access(['document:view']), 'owner', document({ confidentiality: 'CONFIDENTIAL' }))).toBe(true);
  });
});

describe('documentVisibilityWhere', () => {
  it('matches nothing without document:view', () => {
    expect(documentVisibilityWhere(access([]), 'u')).toEqual({ id: { in: [] } });
  });
  it('adds no home limit for organisation-wide viewers', () => {
    const where = documentVisibilityWhere(access(['document:view']), 'u') as { AND: object[] };
    expect(where.AND[0]).toEqual({});
  });
  it('limits home-only viewers to their homes and organisation-wide documents', () => {
    const where = documentVisibilityWhere(access([], { 'home-1': ['document:view'] }), 'u') as { AND: Array<Record<string, unknown>> };
    expect(where.AND[0]).toEqual({ OR: [{ careHomeId: { in: ['home-1'] } }, { careHomeId: null }] });
  });
});

describe('canSeeDownloadHistory and canOpenAsRecipient', () => {
  it('shows downloads to the owner and exporters', () => {
    expect(canSeeDownloadHistory(access([]), 'owner', document())).toBe(true);
    expect(canSeeDownloadHistory(access(['document:export']), 'u', document())).toBe(true);
    expect(canSeeDownloadHistory(access(['document:view']), 'u', document())).toBe(false);
  });
  it('lets only the recipient open a current acknowledgement', () => {
    expect(canOpenAsRecipient({ userId: 'u', status: 'PENDING' }, 'u')).toBe(true);
    expect(canOpenAsRecipient({ userId: 'u', status: 'SUPERSEDED' }, 'u')).toBe(false);
    expect(canOpenAsRecipient({ userId: 'x', status: 'PENDING' }, 'u')).toBe(false);
  });
});

import { approvalDecision, baseReference, newVersionDecision, nextVersionNumber, versionReference, versionsToArchive } from './continuity-plan-version.helper';

const draft = { status: 'DRAFT' as const, ownerId: 'owner', createdBy: { id: 'author' } };

describe('plan references', () => {
  it('shares the first version’s reference across versions', () => {
    expect(baseReference('BCP-2026-0003-v2')).toBe('BCP-2026-0003');
    expect(baseReference('BCP-2026-0003')).toBe('BCP-2026-0003');
    expect(versionReference('BCP-2026-0003', 1)).toBe('BCP-2026-0003');
    expect(versionReference('BCP-2026-0003', 3)).toBe('BCP-2026-0003-v3');
  });
});

describe('approvalDecision', () => {
  it('lets a third person approve a draft', () => expect(approvalDecision(draft, 'someone-else').ok).toBe(true));
  it('blocks the owner and the author', () => {
    expect(approvalDecision(draft, 'owner').ok).toBe(false);
    expect(approvalDecision(draft, 'author').ok).toBe(false);
  });
  it('only approves drafts', () => expect(approvalDecision({ ...draft, status: 'ACTIVE' }, 'x').ok).toBe(false));
});

describe('versions', () => {
  const siblings = [{ id: 'a', status: 'ACTIVE' as const, versionNumber: 1 }, { id: 'b', status: 'DRAFT' as const, versionNumber: 2 }];
  it('allows one draft at a time', () => {
    expect(newVersionDecision({ status: 'ACTIVE' }, [siblings[0]]).ok).toBe(true);
    expect(newVersionDecision({ status: 'ACTIVE' }, siblings).ok).toBe(false);
    expect(newVersionDecision({ status: 'DRAFT' }, [])).toMatchObject({ ok: false });
  });
  it('retires the earlier live version when a new one goes live', () => expect(versionsToArchive(siblings, 'b')).toEqual(['a']));
  it('numbers the next version after the highest', () => expect(nextVersionNumber(siblings)).toBe(3));
});

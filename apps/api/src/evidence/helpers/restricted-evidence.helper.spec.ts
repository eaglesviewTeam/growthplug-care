import { canReadEvidence, evidenceListFilter, restrictedEvidenceFilter } from './restricted-evidence.helper';

const nobody = { all: false, homeIds: [] };
const oneHome = { all: false, homeIds: ['home-1'] };
const everywhere = { all: true, homeIds: ['home-1', 'home-2'] };

describe('restricted evidence', () => {
  it('hides safeguarding files from people without safeguarding access', () => {
    expect(canReadEvidence({ linkedEntityType: 'SafeguardingCase', careHomeId: 'home-1' }, nobody)).toBe(false);
  });

  it('shows a safeguarding file only in homes where the user may read cases', () => {
    expect(canReadEvidence({ linkedEntityType: 'SafeguardingCase', careHomeId: 'home-1' }, oneHome)).toBe(true);
    expect(canReadEvidence({ linkedEntityType: 'SafeguardingCase', careHomeId: 'home-2' }, oneHome)).toBe(false);
    expect(canReadEvidence({ linkedEntityType: 'SafeguardingCase', careHomeId: null }, oneHome)).toBe(false);
  });

  it('leaves every other file alone', () => {
    expect(canReadEvidence({ linkedEntityType: 'Audit', careHomeId: 'home-2' }, nobody)).toBe(true);
    expect(canReadEvidence({ linkedEntityType: null, careHomeId: null }, nobody)).toBe(true);
  });

  it('adds no filter for organisation-wide safeguarding access', () => {
    expect(restrictedEvidenceFilter(everywhere)).toEqual({});
  });

  it('filters lists to permitted homes, keeping unlinked and other files', () => {
    expect(restrictedEvidenceFilter(oneHome)).toEqual({
      AND: [{ OR: [{ linkedEntityType: null }, { linkedEntityType: { not: 'SafeguardingCase' } }, { careHomeId: { in: ['home-1'] } }] }],
    });
  });

  it('never serves a document version file through the generic endpoints', () => {
    expect(canReadEvidence({ linkedEntityType: 'DocumentVersion', careHomeId: 'home-1' }, everywhere)).toBe(false);
    expect(evidenceListFilter(everywhere)).toEqual({ AND: [{ OR: [{ linkedEntityType: null }, { linkedEntityType: { not: 'DocumentVersion' } }] }] });
    expect(evidenceListFilter(oneHome).AND).toHaveLength(2);
  });
});

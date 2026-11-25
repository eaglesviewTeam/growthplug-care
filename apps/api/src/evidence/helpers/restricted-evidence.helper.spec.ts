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

import { canReadEvidenceFor, evidenceVisibilityFilter, RESTRICTED_EVIDENCE_PERMISSIONS } from './restricted-evidence.helper';

describe('restricted evidence permission registry', () => {
  const grants = (held: Record<string, { all: boolean; homeIds: string[] }>) => (key: string) => held[key] ?? { all: false, homeIds: [] };

  it('maps each restricted record type to its own permission', () => {
    expect(RESTRICTED_EVIDENCE_PERMISSIONS).toEqual({
      SafeguardingCase: 'safeguarding:view',
      Resident: 'resident:view',
      CarePlan: 'clinical:view',
      ResidentAssessment: 'clinical:view',
    });
  });

  it('shows a resident file only in homes where resident:view is held', () => {
    const scopeFor = grants({ 'resident:view': { all: false, homeIds: ['home-1'] } });
    expect(canReadEvidenceFor({ linkedEntityType: 'Resident', careHomeId: 'home-1' }, scopeFor)).toBe(true);
    expect(canReadEvidenceFor({ linkedEntityType: 'Resident', careHomeId: 'home-2' }, scopeFor)).toBe(false);
  });

  it('keeps clinical files behind clinical:view, not resident:view', () => {
    const scopeFor = grants({ 'resident:view': { all: true, homeIds: [] } });
    expect(canReadEvidenceFor({ linkedEntityType: 'CarePlan', careHomeId: 'home-1' }, scopeFor)).toBe(false);
    expect(canReadEvidenceFor({ linkedEntityType: 'ResidentAssessment', careHomeId: 'home-1' }, grants({ 'clinical:view': { all: true, homeIds: [] } }))).toBe(true);
  });

  it('builds one list clause per restricted type the user cannot read everywhere', () => {
    const everything = () => ({ all: true, homeIds: [] });
    expect(evidenceVisibilityFilter(everything).AND).toHaveLength(1);
    const filter = evidenceVisibilityFilter(grants({ 'safeguarding:view': { all: true, homeIds: [] } }));
    expect(filter.AND).toHaveLength(4);
  });
});

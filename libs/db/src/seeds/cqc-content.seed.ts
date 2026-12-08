import type { PrismaClient } from '../generated-client';

/**
 * Demo content for the CQC library: assessment questions and outcomes for each framework item, descriptions and domains
 * for the regulations (adding 9A and 20A), and links from the demo evidence to the requirements, statements and
 * regulations it supports. The wording is generic placeholder text for demonstrations, not CQC's or the law's.
 */
const REGULATION_DETAILS: Record<string, { domains: string[]; description: string; expectedEvidence: string; title?: string }> = {
  'Regulation 9': { domains: ['RESPONSIVE', 'CARING'], description: 'People receive care that is appropriate to their needs and reflects their preferences.', expectedEvidence: 'Care plans, reviews and records of what people asked for.' },
  'Regulation 10': { domains: ['CARING'], description: 'People are treated with dignity and respect, and their privacy is protected.', expectedEvidence: 'Observation records, resident and family feedback.' },
  'Regulation 11': { domains: ['EFFECTIVE'], description: 'Care is only given with the consent of the person, or in line with the law where they cannot consent.', expectedEvidence: 'Consent forms and mental capacity assessments.' },
  'Regulation 12': { domains: ['SAFE'], description: 'Care and treatment is provided safely, with risks assessed and medicines managed properly.', expectedEvidence: 'Risk assessments, medication audits, infection control audits.' },
  'Regulation 13': { domains: ['SAFE'], description: 'People are protected from abuse and improper treatment.', expectedEvidence: 'Safeguarding policy, referral log, staff training records.' },
  'Regulation 14': { domains: ['EFFECTIVE', 'CARING'], description: 'People have enough to eat and drink to keep them healthy.', expectedEvidence: 'Food and fluid charts, weight monitoring.' },
  'Regulation 15': { domains: ['SAFE'], description: 'Premises and equipment are clean, secure, suitable and properly maintained.', expectedEvidence: 'Maintenance logs, equipment servicing, fire safety records.' },
  'Regulation 16': { domains: ['RESPONSIVE', 'WELL_LED'], description: 'Complaints are received, investigated and acted on.', expectedEvidence: 'Complaints log and outcome letters.' },
  'Regulation 17': { domains: ['WELL_LED'], description: 'Systems and processes assess, monitor and improve the quality and safety of the service.', expectedEvidence: 'Governance minutes, audits, improvement plans.' },
  'Regulation 18': { domains: ['SAFE', 'EFFECTIVE'], description: 'There are enough suitably trained and supported staff.', expectedEvidence: 'Schedules, training matrix, supervision and appraisal records.' },
  'Regulation 19': { domains: ['SAFE', 'WELL_LED'], description: 'Staff are fit and proper for the work, with the checks done before they start.', expectedEvidence: 'Recruitment checklists, DBS and reference records.' },
  'Regulation 20': { domains: ['WELL_LED', 'RESPONSIVE'], description: 'People are told promptly and honestly when something goes wrong.', expectedEvidence: 'Duty of candour letters and the incident log.' },
};

const NEW_REGULATIONS = [
  { reference: 'Regulation 9A', title: 'Visiting and accompanying', domains: ['CARING', 'RESPONSIVE'], description: 'People can receive visitors and be accompanied, except where it is not safe.', expectedEvidence: 'Visiting policy and records of how visits are supported.' },
  { reference: 'Regulation 20A', title: 'Requirement as to display of performance assessments', domains: ['WELL_LED'], description: 'The latest performance assessment is displayed where people can see it, including on the website.', expectedEvidence: 'Photographs or screenshots of where it is displayed.' },
];

/** Items that also count towards a second key question, to show one item feeding several. */
const EXTRA_STATEMENT_DOMAINS: Record<string, string[]> = { S1: ['WELL_LED'], R4: ['WELL_LED'], E3: ['RESPONSIVE'] };
const EXTRA_KLOE_DOMAINS: Record<string, string[]> = { S6: ['WELL_LED'], W2: ['SAFE'], E4: ['RESPONSIVE'] };

/** Breach indicators by key question: signs that the regulation behind the item may be breached. */
const BREACH_INDICATORS: Record<string, string[]> = {
  SAFE: ['Risk assessments missing or out of date', 'Medicines not given as prescribed', 'Safeguarding concern not referred'],
  EFFECTIVE: ['Consent not recorded', 'Training out of date for core staff'],
  CARING: ['People not treated with dignity', 'Privacy not respected during personal care'],
  RESPONSIVE: ['Care plans not reviewed after a change in need', 'Complaints not answered within the deadline'],
  WELL_LED: ['Audits not completed or not acted on', 'Notifications not sent to CQC'],
};

/** Evidence lines every item is checked against, one per line, so a question can point at one of them. */
const EVIDENCE_LINES = ['Records or audits that show this in practice', 'Feedback from people using the service or their families', 'Observation notes from the walk-round'];

/** Questions in the points-based format, each pointing at the evidence line that proves it. */
const questionsFor = (opening: string) => [
  { text: opening, yesPoints: null, noPoints: null, evidencePoints: null, evidenceRequirement: EVIDENCE_LINES[0] },
  { text: 'What has changed since the last assessment, and what evidence shows it?', yesPoints: null, noPoints: null, evidencePoints: null, evidenceRequirement: EVIDENCE_LINES[0] },
  { text: 'Would people using the service and staff say the same?', yesPoints: null, noPoints: null, evidencePoints: null, evidenceRequirement: EVIDENCE_LINES[1] },
  { text: 'Was this seen in practice during the walk-round?', yesPoints: null, noPoints: null, evidencePoints: null, evidenceRequirement: EVIDENCE_LINES[2] },
];

/** Which statement points to which regulation, for the demo. */
const STATEMENT_REGULATIONS: Record<string, string> = { S3: 'Regulation 13', S5: 'Regulation 15', S6: 'Regulation 18', S7: 'Regulation 12', S8: 'Regulation 12', E6: 'Regulation 11', C1: 'Regulation 10', R1: 'Regulation 9', R4: 'Regulation 16', W5: 'Regulation 17' };

export async function enrichCqcCatalogue(prisma: PrismaClient, organisationId: string): Promise<void> {
  for (const extra of NEW_REGULATIONS) {
    if (!(await prisma.regulation.findFirst({ where: { organisationId, reference: extra.reference } }))) {
      await prisma.regulation.create({ data: { organisationId, reference: extra.reference, title: extra.title, description: extra.description, expectedEvidence: extra.expectedEvidence, domains: extra.domains as never, isSample: true } });
    }
  }
  for (const [reference, details] of Object.entries(REGULATION_DETAILS)) {
    await prisma.regulation.updateMany({ where: { organisationId, reference }, data: { description: details.description, expectedEvidence: details.expectedEvidence, domains: details.domains as never, isSample: true } });
  }
  const regulations = await prisma.regulation.findMany({ where: { organisationId }, select: { id: true, reference: true } });
  const statements = await prisma.qualityStatement.findMany({ where: { organisationId }, select: { id: true, reference: true, title: true, domain: true } });
  for (const statement of statements) {
    const regulation = regulations.find((entry) => entry.reference === STATEMENT_REGULATIONS[statement.reference]);
    await prisma.qualityStatement.update({
      where: { id: statement.id },
      data: {
        assessmentQuestions: questionsFor(`Does the home show that it meets “${statement.title}”?`) as never,
        expectedOutcomes: [`People experience care that meets this expectation: ${statement.title.toLowerCase()}.`, 'Staff can explain how they put it into practice.'].join('\n'),
        evidenceRequirements: EVIDENCE_LINES.join('\n'),
        domains: [statement.domain, ...(EXTRA_STATEMENT_DOMAINS[statement.reference] ?? [])] as never,
        breachIndicators: BREACH_INDICATORS[statement.domain] ?? [],
        ...(regulation ? { regulations: { set: [{ id: regulation.id }] } } : {}),
      },
    });
  }
  const kloes = await prisma.kloe.findMany({ where: { organisationId }, select: { id: true, reference: true, domain: true } });
  for (const kloe of kloes) {
    await prisma.kloe.update({
      where: { id: kloe.id },
      data: {
        assessmentQuestions: questionsFor('Can the home answer this question with what it does in practice?') as never,
        expectedOutcomes: ['The answer is supported by records and what people tell you.', 'Any gaps already have an improvement action.'].join('\n'),
        evidenceRequirements: EVIDENCE_LINES.join('\n'),
        domains: [kloe.domain, ...(EXTRA_KLOE_DOMAINS[kloe.reference] ?? [])] as never,
        breachIndicators: BREACH_INDICATORS[kloe.domain] ?? [],
      },
    });
  }
}

/** Gives the demo evidence something to support, and varied review dates so the register shows every status. */
export async function linkDemoEvidence(prisma: PrismaClient, organisationId: string): Promise<number> {
  const evidence = await prisma.evidence.findMany({ where: { organisationId, linkedEntityType: 'ComplianceReview', deletedAt: null }, orderBy: { createdAt: 'asc' } });
  const reviews = await prisma.complianceReview.findMany({ where: { id: { in: evidence.map((row) => row.linkedEntityId ?? '') } }, select: { id: true, requirementId: true } });
  const requirements = await prisma.complianceRequirement.findMany({
    where: { organisationId },
    select: { id: true, cqcDomains: true, qualityStatements: { select: { id: true } }, regulations: { select: { id: true } } },
  });
  // The evidence also supports the first few statements of each domain it covers, so the demo has coverage everywhere.
  const statementsByDomain = new Map<string, string[]>();
  for (const statement of await prisma.qualityStatement.findMany({ where: { organisationId, status: 'PUBLISHED' }, orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }], select: { id: true, domain: true } })) {
    statementsByDomain.set(statement.domain, [...(statementsByDomain.get(statement.domain) ?? []), statement.id]);
  }
  const DAY = 86_400_000;
  let linked = 0;
  for (const [index, row] of evidence.entries()) {
    const requirement = requirements.find((entry) => entry.id === reviews.find((review) => review.id === row.linkedEntityId)?.requirementId);
    if (!requirement) continue;
    const links = [
      { entityType: 'ComplianceRequirement', entityId: requirement.id },
      ...[...new Set([...requirement.qualityStatements.map((entry) => entry.id), ...requirement.cqcDomains.flatMap((domain) => (statementsByDomain.get(domain) ?? []).slice(0, 6))])].map((id) => ({ entityType: 'QualityStatement', entityId: id })),
      ...requirement.regulations.map((entry) => ({ entityType: 'Regulation', entityId: entry.id })),
    ];
    await prisma.evidenceLink.createMany({ data: links.map((link) => ({ organisationId, evidenceId: row.id, ...link })), skipDuplicates: true });
    // Most evidence is in date; a few pieces are about to expire and a few already have.
    const expiryDate = new Date(Date.now() + (index % 11 === 0 ? -20 : index % 7 === 1 ? 20 : 300) * DAY);
    await prisma.evidence.update({ where: { id: row.id }, data: { domains: requirement.cqcDomains, expiryDate, source: 'Upload', category: row.category ?? 'Compliance evidence' } });
    linked++;
  }
  return linked;
}

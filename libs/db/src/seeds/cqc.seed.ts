import type { PrismaClient } from '../generated-client';
import { DEMO_FRAMEWORK, DEMO_KLOE_FRAMEWORK, DEMO_KLOES, DEMO_QUALITY_STATEMENTS, DEMO_REGULATIONS, DEMO_REQUIREMENT_LINKS } from './demo-cqc.constants';

/** The demo framework, its quality statements and the regulations. */
export async function seedCqcCatalogue(prisma: PrismaClient, organisationId: string): Promise<void> {
  const framework = await prisma.assessmentFramework.create({ data: { organisationId, isSample: true, ...DEMO_FRAMEWORK } });
  for (const [index, statement] of DEMO_QUALITY_STATEMENTS.entries()) {
    await prisma.qualityStatement.create({ data: { organisationId, frameworkId: framework.id, sortOrder: index, ...statement } });
  }
  for (const regulation of DEMO_REGULATIONS) await prisma.regulation.create({ data: { organisationId, isSample: true, ...regulation } });
}

/** The key lines of enquiry, under their own framework. */
export async function seedCqcKloes(prisma: PrismaClient, organisationId: string): Promise<void> {
  const framework = await prisma.assessmentFramework.create({ data: { organisationId, isSample: true, ...DEMO_KLOE_FRAMEWORK } });
  for (const [index, kloe] of DEMO_KLOES.entries()) {
    await prisma.kloe.create({ data: { organisationId, frameworkId: framework.id, sortOrder: index, ...kloe } });
  }
}

/** Links demo requirements to catalogue items by reference. Safe to repeat: each link list is replaced, not added to. */
export async function linkRequirementsToCatalogue(prisma: PrismaClient, organisationId: string, requirements: Array<{ id: string; title: string }>): Promise<number> {
  const [statements, kloes, regulations] = await Promise.all([
    prisma.qualityStatement.findMany({ where: { organisationId }, select: { id: true, reference: true } }),
    prisma.kloe.findMany({ where: { organisationId }, select: { id: true, reference: true } }),
    prisma.regulation.findMany({ where: { organisationId }, select: { id: true, reference: true } }),
  ]);
  const idOf = (rows: Array<{ id: string; reference: string }>, references: string[]) =>
    references.map((reference) => rows.find((row) => row.reference === reference)?.id).filter((id): id is string => !!id).map((id) => ({ id }));
  let linked = 0;
  for (const requirement of requirements) {
    const links = DEMO_REQUIREMENT_LINKS[requirement.title];
    if (!links) continue;
    await prisma.complianceRequirement.update({
      where: { id: requirement.id },
      data: {
        qualityStatements: { set: idOf(statements, links.statements) },
        kloes: { set: idOf(kloes, links.kloes) },
        regulations: { set: idOf(regulations, links.regulations) },
      },
    });
    linked++;
  }
  return linked;
}

/** Everything CQC for a fresh demo database. */
export async function seedCqcFramework(prisma: PrismaClient, organisationId: string, requirements: Array<{ id: string; title: string }>): Promise<void> {
  await seedCqcCatalogue(prisma, organisationId);
  await seedCqcKloes(prisma, organisationId);
  await linkRequirementsToCatalogue(prisma, organisationId, requirements);
}

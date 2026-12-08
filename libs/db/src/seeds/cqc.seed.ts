import { PLATFORM_FRAMEWORKS, PLATFORM_REGULATIONS, type PlatformFramework } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';
import { DEMO_REQUIREMENT_LINKS } from './demo-cqc.constants';

/** Installs one GrowthPlug Care framework, marked as a platform framework so it can be reset but not deleted. */
async function seedPlatformFramework(prisma: PrismaClient, organisationId: string, template: PlatformFramework): Promise<void> {
  const framework = await prisma.assessmentFramework.create({
    data: { organisationId, isSample: true, name: template.name, description: template.description, itemKind: template.itemKind, itemLabel: template.itemLabel, isPlatform: true, platformKey: template.key },
  });
  for (const [index, item] of template.items.entries()) {
    const shared = { organisationId, frameworkId: framework.id, sortOrder: index, reference: item.reference, domain: item.domain, domains: [item.domain] };
    if (template.itemKind === 'KLOE') await prisma.kloe.create({ data: { ...shared, question: item.heading } });
    else await prisma.qualityStatement.create({ data: { ...shared, title: item.heading } });
  }
}

/** The quality statements framework and the regulations. */
export async function seedCqcCatalogue(prisma: PrismaClient, organisationId: string): Promise<void> {
  await seedPlatformFramework(prisma, organisationId, PLATFORM_FRAMEWORKS[0]);
  for (const regulation of PLATFORM_REGULATIONS) await prisma.regulation.create({ data: { organisationId, isSample: true, ...regulation } });
}

/** The key lines of enquiry, under their own framework. */
export async function seedCqcKloes(prisma: PrismaClient, organisationId: string): Promise<void> {
  await seedPlatformFramework(prisma, organisationId, PLATFORM_FRAMEWORKS[1]);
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

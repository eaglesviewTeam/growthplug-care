import { DEFAULT_CARE_FORMS } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';

/** Gives the demo organisation GrowthPlug's default forms, published and ready to fill in. */
export async function seedCareForms(prisma: PrismaClient, context: { organisationId: string; users: Map<string, string> }): Promise<number> {
  const { organisationId, users } = context;
  const categories = new Map<string, string>();
  for (const [index, form] of DEFAULT_CARE_FORMS.entries()) {
    let categoryId = categories.get(form.category);
    if (!categoryId) {
      categoryId = (await prisma.careFormCategory.create({ data: { organisationId, name: form.category, sortOrder: index } })).id;
      categories.set(form.category, categoryId);
    }
    await prisma.careForm.create({
      data: { organisationId, categoryId, key: form.key, name: form.name, stage: form.stage, applicability: form.applicability, status: 'PUBLISHED', version: 1, draftDefinition: form.definition as never, publishedDefinition: form.definition as never, publishedAt: new Date(), publishedById: users.get('sarah') },
    });
  }
  return DEFAULT_CARE_FORMS.length;
}

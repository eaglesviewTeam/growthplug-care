import { PrismaClient } from '@growthplug-care/db';
import { ApiClient } from './api-client';

export const DEMO_PASSWORD = 'Welcome12345';
export const PLATFORM_ADMIN = { email: 'platform@growthplug.test', password: 'Platform12345' };

/** Seeded people (see libs/db/src/seeds/demo-data.constants.ts) keyed by what they do. */
export const PEOPLE = {
  administrator: 'sarah.mitchell@careplusparadise.test',
  complianceManager: 'kemi.brown@careplusparadise.test',
  regionalManager: 'helen.carter@careplusparadise.test',
  oakfieldManager: 'david.okafor@careplusparadise.test',
  willowManager: 'maya.singh@careplusparadise.test',
  elmManager: 'tom.reeves@careplusparadise.test',
  auditor: 'ade.bello@careplusparadise.test',
  staff: 'priya.nair@careplusparadise.test',
} as const;

export type PersonKey = keyof typeof PEOPLE;

export async function signIn(baseUrl: string, person: PersonKey): Promise<ApiClient> {
  return new ApiClient(baseUrl, person).login(PEOPLE[person], DEMO_PASSWORD);
}

export async function signInPlatformAdmin(baseUrl: string): Promise<ApiClient> {
  return new ApiClient(baseUrl, 'platform').login(PLATFORM_ADMIN.email, PLATFORM_ADMIN.password, '/admin/auth/login');
}

let prisma: PrismaClient | null = null;
/** Direct database access for the few things only the database can do (reading ids the API hides, ageing records). */
export function database(): PrismaClient {
  prisma ??= new PrismaClient();
  return prisma;
}
export async function closeDatabase(): Promise<void> {
  await prisma?.$disconnect();
  prisma = null;
}

export const isoDate = (offsetDays = 0): string => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

/** Looks up a seeded care home id by code (OAK, WIL, ELM ...). */
export async function homeId(code: string): Promise<string> {
  const home = await database().careHome.findFirstOrThrow({ where: { code } });
  return home.id;
}

export const SECOND_ORGANISATION = { legalName: 'Birch Care Ltd', administratorEmail: 'admin@birchcare.test', password: 'Birch-Pass-12345' };

/**
 * A second organisation with one activated administrator, for tests that check one organisation cannot see another's records.
 * Created through the platform console like a real one; only the invitation step is skipped by activating the account directly.
 */
export async function ensureSecondOrganisation(baseUrl: string): Promise<{ organisationId: string; administrator: ApiClient }> {
  const bcrypt = await import('bcrypt');
  const db = database();
  let organisation = await db.organisation.findFirst({ where: { legalName: SECOND_ORGANISATION.legalName } });
  if (!organisation) {
    const platform = await signInPlatformAdmin(baseUrl);
    const created = await platform.post('/admin/organisations', {
      legalName: SECOND_ORGANISATION.legalName,
      contactEmail: 'hello@birchcare.test',
      subscriptionPackage: 'FULL_PLATFORM',
      administrator: { firstName: 'Beth', lastName: 'Birch', email: SECOND_ORGANISATION.administratorEmail },
    });
    if (created.status >= 300) throw new Error(`Could not create the second organisation: ${created.status} ${created.text.slice(0, 300)}`);
    organisation = await db.organisation.findFirstOrThrow({ where: { legalName: SECOND_ORGANISATION.legalName } });
  }
  await db.user.updateMany({
    where: { email: SECOND_ORGANISATION.administratorEmail },
    data: { passwordHash: await bcrypt.hash(SECOND_ORGANISATION.password, 10), accountStatus: 'ACTIVE', mustChangePassword: false, activatedAt: new Date() },
  });
  const administrator = await new ApiClient(baseUrl, 'birch-administrator').login(SECOND_ORGANISATION.administratorEmail, SECOND_ORGANISATION.password);
  return { organisationId: organisation.id, administrator };
}

/** Gives an invited person a password so a test can sign in as them (the invitation email is not sent in tests). */
export async function activateUser(email: string, password = DEMO_PASSWORD): Promise<void> {
  const bcrypt = await import('bcrypt');
  await database().user.updateMany({ where: { email }, data: { passwordHash: await bcrypt.hash(password, 10), accountStatus: 'ACTIVE', mustChangePassword: false, activatedAt: new Date() } });
}

/** Creates a role with exactly these permissions, invites a person into it at one home, and signs them in. */
export async function personWithPermissions(baseUrl: string, administrator: ApiClient, options: { key: string; permissions: string[]; homeCode: string; organisationWide?: boolean }): Promise<ApiClient> {
  const email = `${options.key}@careplusparadise.test`;
  let role = (await administrator.get('/roles')).body.find((entry: { name: string }) => entry.name === `E2E ${options.key}`);
  if (!role) {
    const created = await administrator.post('/roles', { name: `E2E ${options.key}`, description: 'Created by the end-to-end suite.', permissions: options.permissions });
    if (created.status >= 300) throw new Error(`Could not create the role: ${created.status} ${created.text.slice(0, 200)}`);
    role = created.body;
  }
  if (!(await database().user.findFirst({ where: { email } }))) {
    const invited = await administrator.post('/users', { firstName: 'E2E', lastName: options.key, email, assignments: [options.organisationWide ? { roleId: role.id, scopeType: 'ORGANISATION' } : { roleId: role.id, scopeType: 'CARE_HOME', careHomeId: await homeId(options.homeCode) }] });
    if (invited.status >= 300) throw new Error(`Could not invite: ${invited.status} ${invited.text.slice(0, 200)}`);
  }
  await activateUser(email);
  return new ApiClient(baseUrl, options.key).login(email, DEMO_PASSWORD);
}

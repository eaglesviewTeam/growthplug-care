import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) + days * DAY);
const financialYearOf = (date: Date) => (date.getUTCMonth() + 1 >= 4 ? date.getUTCFullYear() : date.getUTCFullYear() - 1);

const BUDGETS = [
  { home: null, category: 'IT and software', budget: 24000, actual: 9800 },
  { home: null, category: 'Training', budget: 18000, actual: 6200 },
  { home: 'OAK', category: 'Care supplies', budget: 30000, actual: 18400 },
  { home: 'OAK', category: 'Catering and food', budget: 42000, actual: 26900 },
  { home: 'OAK', category: 'Maintenance and repairs', budget: 9000, actual: 9650 },
  { home: 'WIL', category: 'Care supplies', budget: 26000, actual: 11300 },
  { home: 'WIL', category: 'Equipment', budget: 8000, actual: 7400 },
  { home: 'ELM', category: 'Cleaning and housekeeping', budget: 6500, actual: 2100 },
];

const CONTRACTS = [
  { title: 'Clinical waste collection', home: 'OAK', counterparty: 'GreenCycle Waste', start: -700, end: 40, value: 5400, notice: 30, autoRenews: false, status: 'EXPIRING' as const },
  { title: 'Laundry service', home: null, counterparty: 'CleanLinen Services', start: -300, end: 200, value: 31000, notice: 60, autoRenews: false, status: 'ACTIVE' as const },
  { title: 'Fire alarm maintenance', home: 'WIL', counterparty: 'SafeAlarm Ltd', start: -250, end: 75, value: 2800, notice: 30, autoRenews: false, status: 'EXPIRING' as const },
  { title: 'Telephone and broadband', home: null, counterparty: 'ConnectCo', start: -400, end: null, renewal: 25, value: 7600, notice: 14, autoRenews: true, status: 'EXPIRING' as const },
  { title: 'Pest control', home: 'ELM', counterparty: 'PestAway', start: -800, end: -10, value: 1200, notice: 30, autoRenews: false, status: 'EXPIRED' as const },
];

const LICENCES = [
  { name: 'Microsoft 365 Business', vendor: 'Microsoft', seats: 60, used: 54, cost: 9360, renewal: 140, home: null },
  { name: 'Schedule and timesheet software', vendor: 'RotaWorks', seats: 40, used: 38, cost: 4200, renewal: 25, home: null },
  { name: 'Endpoint protection', vendor: 'SecureNet', seats: 30, used: 22, cost: 1650, renewal: 12, home: null },
  { name: 'Call-bell system licence', vendor: 'CareCall', seats: 1, used: 1, cost: 950, renewal: 300, home: 'OAK' },
];

/**
 * Budgets for the current financial year, contracts at different stages of their term and a few IT licences.
 * Returns how many contracts were created, so the caller can set the CTR reference sequence.
 */
export async function seedBusiness(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<number> {
  const { organisationId, year, homes, users } = context;
  const financialYear = financialYearOf(new Date());
  const homeId = (code: string | null) => (code ? (homes.get(code) as string) : null);

  for (const line of BUDGETS) {
    await prisma.budgetLine.create({
      data: { organisationId, careHomeId: homeId(line.home), financialYear, category: line.category, budgetAmount: line.budget, actualAmount: line.actual, createdBy: { id: users.get('sarah'), name: 'Sarah Mitchell' } },
    });
  }
  for (const [index, contract] of CONTRACTS.entries()) {
    await prisma.businessContract.create({
      data: {
        organisationId, careHomeId: homeId(contract.home), reference: `CTR-${year}-${String(index + 1).padStart(4, '0')}`, title: contract.title, counterparty: contract.counterparty,
        startDate: daysFromNow(contract.start), endDate: contract.end === null ? null : daysFromNow(contract.end), renewalDate: 'renewal' in contract && contract.renewal ? daysFromNow(contract.renewal) : null,
        value: contract.value, noticeDays: contract.notice, autoRenews: contract.autoRenews, status: contract.status, ownerId: users.get(contract.home === 'OAK' ? 'oakfield' : contract.home === 'WIL' ? 'willow' : contract.home === 'ELM' ? 'elm' : 'sarah') ?? null,
        createdBy: { id: users.get('sarah'), name: 'Sarah Mitchell' },
      },
    });
  }
  for (const licence of LICENCES) {
    await prisma.itLicence.create({
      data: { organisationId, careHomeId: homeId(licence.home), name: licence.name, vendor: licence.vendor, seats: licence.seats, seatsUsed: licence.used, annualCost: licence.cost, renewalDate: daysFromNow(licence.renewal), ownerId: users.get('sarah') ?? null, createdBy: { id: users.get('sarah'), name: 'Sarah Mitchell' } },
    });
  }
  return CONTRACTS.length;
}

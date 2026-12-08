import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const startOfToday = () => new Date(new Date().setUTCHours(0, 0, 0, 0));
const daysFromNow = (days: number) => new Date(startOfToday().getTime() + days * DAY);

interface DemoAsset {
  key: string;
  /** Home code; null for an organisation-wide asset. */
  home: string | null;
  parent?: string;
  category: 'BUILDING' | 'FACILITY' | 'EQUIPMENT' | 'FURNITURE' | 'MEDICAL_DEVICE' | 'IT_EQUIPMENT' | 'OTHER';
  name: string;
  location?: string;
  manufacturer?: string;
  modelName?: string;
  serialNumber?: string;
  purchaseCost?: number;
  purchasedDaysAgo?: number;
  warrantyInDays?: number;
  condition?: string;
  status?: 'ACTIVE' | 'IN_REPAIR' | 'OUT_OF_SERVICE';
  lastServicedDaysAgo?: number;
  nextServiceInDays?: number;
  owner?: string;
}

const DEMO_ASSETS: DemoAsset[] = [
  { key: 'oak-building', home: 'OAK', category: 'BUILDING', name: 'Oakfield House main building', location: 'Brighton', condition: 'Good' },
  { key: 'oak-boiler', home: 'OAK', parent: 'oak-building', category: 'FACILITY', name: 'Boiler room', location: 'Ground floor, east', condition: 'Fair', lastServicedDaysAgo: 340, nextServiceInDays: 25, owner: 'oakfield' },
  { key: 'oak-lift', home: 'OAK', parent: 'oak-building', category: 'FACILITY', name: 'Passenger lift', location: 'Main stairwell', manufacturer: 'Kone', modelName: 'MonoSpace 500', serialNumber: 'KN-884201', purchaseCost: 24500, purchasedDaysAgo: 1800, warrantyInDays: 18, condition: 'Good', lastServicedDaysAgo: 160, nextServiceInDays: 20, owner: 'oakfield' },
  { key: 'oak-fire', home: 'OAK', parent: 'oak-building', category: 'FACILITY', name: 'Fire alarm panel', location: 'Reception', manufacturer: 'Advanced', modelName: 'MxPro 5', condition: 'Good', lastServicedDaysAgo: 5, nextServiceInDays: 2 },
  { key: 'oak-hoist-1', home: 'OAK', category: 'MEDICAL_DEVICE', name: 'Ceiling hoist, room 6', location: 'Room 6', manufacturer: 'Arjo', modelName: 'Maxi Sky 2', serialNumber: 'AR-55102', purchaseCost: 3900, purchasedDaysAgo: 700, condition: 'Good', lastServicedDaysAgo: 150, nextServiceInDays: 30 },
  { key: 'oak-hoist-2', home: 'OAK', category: 'MEDICAL_DEVICE', name: 'Mobile hoist, first floor', location: 'First floor store', manufacturer: 'Invacare', modelName: 'Robin', serialNumber: 'IV-20931', purchaseCost: 2100, purchasedDaysAgo: 1300, condition: 'Fair', status: 'IN_REPAIR', lastServicedDaysAgo: 175, nextServiceInDays: -5 },
  { key: 'oak-laptop', home: 'OAK', category: 'IT_EQUIPMENT', name: 'Manager’s laptop', location: 'Office', manufacturer: 'Dell', modelName: 'Latitude 5440', serialNumber: 'DL-7741', purchaseCost: 980, purchasedDaysAgo: 400, warrantyInDays: 330, condition: 'Good' },
  { key: 'wil-building', home: 'WIL', category: 'BUILDING', name: 'Willow Court main building', location: 'Brighton', condition: 'Good' },
  { key: 'wil-lift', home: 'WIL', parent: 'wil-building', category: 'FACILITY', name: 'Passenger lift', location: 'Central core', manufacturer: 'Otis', modelName: 'Gen2', serialNumber: 'OT-11872', purchaseCost: 31000, purchasedDaysAgo: 2400, condition: 'Fair', lastServicedDaysAgo: 100, nextServiceInDays: 80 },
  { key: 'wil-nursecall', home: 'WIL', parent: 'wil-building', category: 'EQUIPMENT', name: 'Nurse call system', location: 'Throughout', manufacturer: 'Tunstall', modelName: 'Quantum', purchaseCost: 18000, purchasedDaysAgo: 900, warrantyInDays: 200, condition: 'Good', lastServicedDaysAgo: 60, nextServiceInDays: 120 },
  { key: 'wil-bath', home: 'WIL', category: 'EQUIPMENT', name: 'Assisted bath, second floor', location: 'Second floor bathroom', manufacturer: 'Parker', modelName: 'Pencombe', purchaseCost: 7600, purchasedDaysAgo: 1500, condition: 'Poor', status: 'OUT_OF_SERVICE', lastServicedDaysAgo: 400, nextServiceInDays: -30 },
  { key: 'elm-building', home: 'ELM', category: 'BUILDING', name: 'Elm Grove main building', location: 'Birmingham', condition: 'Good' },
  { key: 'elm-boiler', home: 'ELM', parent: 'elm-building', category: 'FACILITY', name: 'Boiler and heating plant', location: 'Plant room', manufacturer: 'Viessmann', modelName: 'Vitocrossal 200', purchaseCost: 14200, purchasedDaysAgo: 1100, condition: 'Good', lastServicedDaysAgo: 320, nextServiceInDays: 45, owner: 'elm' },
  { key: 'elm-kitchen', home: 'ELM', parent: 'elm-building', category: 'FACILITY', name: 'Kitchen extraction system', location: 'Kitchen', condition: 'Fair', lastServicedDaysAgo: 200, nextServiceInDays: 160 },
  { key: 'org-projector', home: null, category: 'IT_EQUIPMENT', name: 'Training room projector', location: 'Head office', manufacturer: 'Epson', modelName: 'EB-L200', purchaseCost: 850, purchasedDaysAgo: 500, warrantyInDays: 230, condition: 'Good' },
];

interface DemoSchedule {
  home: string;
  asset?: string;
  title: string;
  description?: string;
  frequencyDays: number;
  nextDueInDays: number;
  assignee?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  checklist: string[];
}

const DEMO_SCHEDULES: DemoSchedule[] = [
  { home: 'OAK', asset: 'oak-hoist-1', title: 'Monthly hoist safety check', description: 'Visual and function check of the ceiling hoist and sling attachment points.', frequencyDays: 30, nextDueInDays: 12, assignee: 'oakfield', priority: 'HIGH', checklist: ['Track and rail clear and secure', 'Motor runs smoothly in both directions', 'Emergency lowering works', 'Slings free of fraying'] },
  { home: 'OAK', asset: 'oak-fire', title: 'Weekly fire alarm test', frequencyDays: 7, nextDueInDays: -1, assignee: 'oakfield', priority: 'HIGH', checklist: ['Panel shows no faults', 'Test one call point', 'Sounders audible in every area', 'Result logged in the fire book'] },
  { home: 'OAK', title: 'Quarterly legionella flushing', description: 'Flush all little-used outlets and record temperatures.', frequencyDays: 90, nextDueInDays: 40, priority: 'MEDIUM', checklist: ['Flush unused outlets', 'Record hot water temperature', 'Record cold water temperature'] },
  { home: 'WIL', asset: 'wil-lift', title: 'Lift service', frequencyDays: 180, nextDueInDays: 80, priority: 'MEDIUM', checklist: ['Engineer visit booked', 'Certificate filed'] },
  { home: 'ELM', asset: 'elm-boiler', title: 'Annual boiler service', description: 'Gas safe engineer service and safety certificate.', frequencyDays: 365, nextDueInDays: 45, assignee: 'elm', priority: 'HIGH', checklist: ['Service completed', 'Gas safety certificate uploaded'] },
];

interface DemoWorkOrder {
  home: string;
  asset?: string;
  type: 'PREVENTIVE' | 'REACTIVE' | 'INSPECTION';
  title: string;
  description?: string;
  location?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'REPORTED' | 'ASSIGNED' | 'IN_PROGRESS' | 'AWAITING_PARTS' | 'COMPLETED' | 'VERIFIED';
  reporter: string;
  assignee?: string;
  verifier?: string;
  createdDaysAgo: number;
  dueInDays: number;
  cost?: number;
  labourHours?: number;
  resolution?: string;
  checklist?: Array<{ text: string; result: 'PASS' | 'FAIL' | null; note?: string }>;
}

const DEMO_WORK_ORDERS: DemoWorkOrder[] = [
  { home: 'OAK', type: 'REACTIVE', title: 'Water leaking through ceiling in corridor', description: 'Water dripping from the ceiling tiles outside room 11. Bucket placed.', location: 'First floor corridor', priority: 'CRITICAL', status: 'REPORTED', reporter: 'priya', createdDaysAgo: 0, dueInDays: 1 },
  { home: 'OAK', asset: 'oak-hoist-2', type: 'REACTIVE', title: 'Mobile hoist battery not holding charge', location: 'First floor store', priority: 'HIGH', status: 'AWAITING_PARTS', reporter: 'priya', assignee: 'oakfield', createdDaysAgo: 6, dueInDays: -3 },
  { home: 'OAK', asset: 'oak-fire', type: 'PREVENTIVE', title: 'Weekly fire alarm test', priority: 'HIGH', status: 'COMPLETED', reporter: 'oakfield', assignee: 'oakfield', createdDaysAgo: 8, dueInDays: -5, cost: 0, labourHours: 0.5, resolution: 'Tested call point 4. All sounders working. Logged in the fire book.', checklist: [{ text: 'Panel shows no faults', result: 'PASS' }, { text: 'Test one call point', result: 'PASS' }, { text: 'Sounders audible in every area', result: 'PASS' }, { text: 'Result logged in the fire book', result: 'PASS' }] },
  { home: 'OAK', type: 'REACTIVE', title: 'Dining room door closer too stiff', location: 'Dining room', priority: 'LOW', status: 'ASSIGNED', reporter: 'priya', assignee: 'oakfield', createdDaysAgo: 3, dueInDays: 27 },
  { home: 'OAK', asset: 'oak-lift', type: 'INSPECTION', title: 'Lift safety inspection', priority: 'MEDIUM', status: 'VERIFIED', reporter: 'oakfield', assignee: 'oakfield', verifier: 'compliance', createdDaysAgo: 40, dueInDays: -26, cost: 180, labourHours: 2, resolution: 'Inspection completed. One minor item to follow up.', checklist: [{ text: 'Doors open and close fully', result: 'PASS' }, { text: 'Emergency phone works', result: 'FAIL', note: 'Line is crackly; engineer to check.' }, { text: 'Car lighting working', result: 'PASS' }] },
  { home: 'WIL', asset: 'wil-bath', type: 'REACTIVE', title: 'Assisted bath will not fill', description: 'Hot tap runs but the bath lift stops at half height.', location: 'Second floor bathroom', priority: 'MEDIUM', status: 'IN_PROGRESS', reporter: 'willow', assignee: 'willow', createdDaysAgo: 12, dueInDays: 2 },
  { home: 'WIL', asset: 'wil-nursecall', type: 'REACTIVE', title: 'Call point in room 22 not registering', location: 'Room 22', priority: 'HIGH', status: 'VERIFIED', reporter: 'willow', assignee: 'willow', verifier: 'compliance', createdDaysAgo: 20, dueInDays: -17, cost: 95.5, labourHours: 1.5, resolution: 'Replaced the call point and tested from the desk panel.' },
  { home: 'ELM', asset: 'elm-boiler', type: 'REACTIVE', title: 'No hot water in west wing', location: 'West wing', priority: 'HIGH', status: 'ASSIGNED', reporter: 'elm', assignee: 'elm', createdDaysAgo: 1, dueInDays: 2 },
];

/**
 * Demonstration assets, planned-maintenance schedules and work orders for the CarePlus Paradise organisation.
 * Returns how many assets and work orders were created, so the caller can set the AST and WO reference sequences.
 */
export async function seedAssetsAndMaintenance(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<{ assets: number; workOrders: number }> {
  const { organisationId, year, homes, users } = context;
  const creator = { id: users.get('compliance'), name: 'Kemi Brown' };
  const reference = (prefix: string, number: number) => `${prefix}-${year}-${String(number).padStart(4, '0')}`;

  const assetIds = new Map<string, string>();
  for (const [index, plan] of DEMO_ASSETS.entries()) {
    const asset = await prisma.asset.create({
      data: {
        organisationId,
        careHomeId: plan.home ? (homes.get(plan.home) as string) : null,
        reference: reference('AST', index + 1),
        category: plan.category,
        name: plan.name,
        location: plan.location,
        parentAssetId: plan.parent ? assetIds.get(plan.parent) : undefined,
        manufacturer: plan.manufacturer,
        modelName: plan.modelName,
        serialNumber: plan.serialNumber,
        purchaseCost: plan.purchaseCost,
        purchaseDate: plan.purchasedDaysAgo ? daysFromNow(-plan.purchasedDaysAgo) : undefined,
        warrantyExpiry: plan.warrantyInDays !== undefined ? daysFromNow(plan.warrantyInDays) : undefined,
        condition: plan.condition,
        status: plan.status ?? 'ACTIVE',
        lastServiceAt: plan.lastServicedDaysAgo ? daysFromNow(-plan.lastServicedDaysAgo) : undefined,
        nextServiceDue: plan.nextServiceInDays !== undefined ? daysFromNow(plan.nextServiceInDays) : undefined,
        ownerId: plan.owner ? users.get(plan.owner) : undefined,
        createdBy: creator,
      },
    });
    assetIds.set(plan.key, asset.id);
  }

  const scheduleIds = new Map<string, string>();
  for (const plan of DEMO_SCHEDULES) {
    const schedule = await prisma.maintenanceSchedule.create({
      data: {
        organisationId,
        careHomeId: homes.get(plan.home) as string,
        assetId: plan.asset ? assetIds.get(plan.asset) : undefined,
        title: plan.title,
        description: plan.description,
        frequencyDays: plan.frequencyDays,
        nextDueAt: daysFromNow(plan.nextDueInDays),
        assigneeId: plan.assignee ? users.get(plan.assignee) : undefined,
        checklist: plan.checklist.map((text) => ({ text })),
        priority: plan.priority,
        createdBy: creator,
      },
    });
    scheduleIds.set(plan.title, schedule.id);
  }

  for (const [index, plan] of DEMO_WORK_ORDERS.entries()) {
    const created = daysFromNow(-plan.createdDaysAgo);
    const finished = plan.status === 'COMPLETED' || plan.status === 'VERIFIED';
    const checklist = plan.checklist ?? [];
    await prisma.workOrder.create({
      data: {
        organisationId,
        careHomeId: homes.get(plan.home) as string,
        reference: reference('WO', index + 1),
        type: plan.type,
        assetId: plan.asset ? assetIds.get(plan.asset) : undefined,
        scheduleId: plan.type === 'PREVENTIVE' ? scheduleIds.get('Weekly fire alarm test') : undefined,
        title: plan.title,
        description: plan.description,
        location: plan.location,
        priority: plan.priority,
        status: plan.status,
        reportedById: users.get(plan.reporter) as string,
        assigneeId: plan.assignee ? users.get(plan.assignee) : undefined,
        dueDate: daysFromNow(plan.dueInDays),
        startedAt: ['IN_PROGRESS', 'AWAITING_PARTS', 'COMPLETED', 'VERIFIED'].includes(plan.status) ? new Date(created.getTime() + DAY) : undefined,
        completedAt: finished ? new Date(created.getTime() + 2 * DAY) : undefined,
        verifiedById: plan.verifier ? users.get(plan.verifier) : undefined,
        verifiedAt: plan.status === 'VERIFIED' ? new Date(created.getTime() + 3 * DAY) : undefined,
        cost: plan.cost,
        labourHours: plan.labourHours,
        resolutionNotes: plan.resolution,
        checklistResults: checklist,
        inspectionPassed: plan.type === 'INSPECTION' ? checklist.every((item) => item.result === 'PASS') : undefined,
        createdAt: created,
        createdBy: { id: users.get(plan.reporter), name: 'Seed' },
      },
    });
  }
  return { assets: DEMO_ASSETS.length, workOrders: DEMO_WORK_ORDERS.length };
}

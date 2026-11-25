import type { PrismaClient } from '../generated-client';

const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(new Date().setUTCHours(12, 0, 0, 0) + days * DAY);

interface DemoLine {
  description: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
}

type RequestStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'ORDERED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';

interface DemoRequest {
  home: string;
  requester: string;
  approver?: string;
  title: string;
  category: string;
  status: RequestStatus;
  submittedDaysAgo?: number;
  lines: DemoLine[];
  order?: {
    supplier: string;
    status: 'DRAFT' | 'SENT' | 'PARTIALLY_RECEIVED' | 'RECEIVED';
    sentDaysAgo: number;
    expectedInDays: number;
    /** Deliveries as [days ago, quantity for each line in order]. */
    deliveries: Array<{ daysAgo: number; quantities: number[]; issue?: string }>;
  };
}

const SUPPLIERS = [
  { name: 'Care Supplies Direct', category: 'Medical and care supplies', status: 'APPROVED' as const, rating: 4, paymentTerms: '30 days', contactName: 'Jo Barnes', email: 'orders@caresuppliesdirect.test', phone: '0800 000 1111' },
  { name: 'FreshFields Foods', category: 'Food and catering', status: 'APPROVED' as const, rating: 5, paymentTerms: '14 days', contactName: 'Amir Khan', email: 'trade@freshfields.test', phone: '0800 000 2222' },
  { name: 'BrightClean Ltd', category: 'Cleaning supplies', status: 'APPROVED' as const, rating: 4, paymentTerms: '30 days', contactName: 'Lucy Moore', email: 'sales@brightclean.test', phone: '0800 000 3333' },
  { name: 'MediTech Services', category: 'Equipment', status: 'PENDING' as const, rating: null, paymentTerms: '30 days', contactName: 'Sam Ford', email: 'hello@meditech.test', phone: '0800 000 4444' },
];

const DEMO_REQUESTS: DemoRequest[] = [
  {
    home: 'OAK', requester: 'oakfield', approver: 'sarah', title: 'Incontinence products for the month', category: 'Care supplies', status: 'RECEIVED', submittedDaysAgo: 12,
    lines: [{ description: 'Day pads, case of 100', quantity: 4, unit: 'case', unitPrice: 38.5 }, { description: 'Night pads, case of 80', quantity: 3, unit: 'case', unitPrice: 41 }],
    order: { supplier: 'Care Supplies Direct', status: 'RECEIVED', sentDaysAgo: 10, expectedInDays: -4, deliveries: [{ daysAgo: 3, quantities: [4, 3] }] },
  },
  {
    home: 'OAK', requester: 'oakfield', approver: 'sarah', title: 'Dishwasher repair parts', category: 'Maintenance and repairs', status: 'ORDERED', submittedDaysAgo: 14,
    lines: [{ description: 'Dishwasher pump', quantity: 1, unitPrice: 184.99 }, { description: 'Door seal kit', quantity: 1, unitPrice: 42.5 }],
    order: { supplier: 'Care Supplies Direct', status: 'SENT', sentDaysAgo: 11, expectedInDays: -5, deliveries: [] },
  },
  {
    home: 'WIL', requester: 'willow', title: 'Replacement hoist batteries', category: 'Equipment', status: 'SUBMITTED', submittedDaysAgo: 4,
    lines: [{ description: 'Hoist battery pack', quantity: 4, unitPrice: 155 }],
  },
  {
    home: 'ELM', requester: 'elm', title: 'Cleaning chemicals restock', category: 'Cleaning and housekeeping', status: 'DRAFT',
    lines: [{ description: 'Disinfectant, 5 litre', quantity: 6, unit: 'tub', unitPrice: 14.2 }, { description: 'Floor cleaner, 5 litre', quantity: 4, unit: 'tub', unitPrice: 11.8 }],
  },
  {
    home: 'ELM', requester: 'elm', approver: 'compliance', title: 'Dining room chairs', category: 'Equipment', status: 'APPROVED', submittedDaysAgo: 6,
    lines: [{ description: 'Wipe-clean dining chair', quantity: 12, unitPrice: 112.5 }],
  },
  {
    home: 'OAK', requester: 'oakfield', approver: 'sarah', title: 'Fresh fruit and vegetables, weekly', category: 'Catering and food', status: 'PARTIALLY_RECEIVED', submittedDaysAgo: 40,
    lines: [{ description: 'Mixed fruit box', quantity: 20, unit: 'box', unitPrice: 18.4 }, { description: 'Vegetable box', quantity: 20, unit: 'box', unitPrice: 15.9 }],
    order: {
      supplier: 'FreshFields Foods', status: 'PARTIALLY_RECEIVED', sentDaysAgo: 38, expectedInDays: 3,
      deliveries: [{ daysAgo: 33, quantities: [10, 10] }, { daysAgo: 5, quantities: [6, 5], issue: 'Some fruit was bruised and was returned' }],
    },
  },
  {
    home: 'WIL', requester: 'willow', approver: 'sarah', title: 'Waterproof mattress covers', category: 'Care supplies', status: 'RECEIVED', submittedDaysAgo: 50,
    lines: [{ description: 'Mattress cover, single', quantity: 25, unitPrice: 9.75 }],
    order: { supplier: 'Care Supplies Direct', status: 'RECEIVED', sentDaysAgo: 46, expectedInDays: -35, deliveries: [{ daysAgo: 37, quantities: [25] }] },
  },
];

const pence = (value: number) => Math.round(value * 100);
const total = (lines: DemoLine[]) => lines.reduce((sum, line) => sum + Math.round(line.quantity * pence(line.unitPrice)), 0) / 100;

/**
 * Suppliers, purchase requests at every stage, and the orders and deliveries behind them.
 * Returns how many requests and orders were created, so the caller can set the PR and PO reference sequences.
 */
export async function seedProcurement(
  prisma: PrismaClient,
  context: { organisationId: string; year: number; homes: Map<string, string>; users: Map<string, string> },
): Promise<{ requests: number; orders: number }> {
  const { organisationId, year, homes, users } = context;
  const person = (key: string) => users.get(key) as string;
  const suppliers = new Map<string, string>();
  for (const supplier of SUPPLIERS) {
    const row = await prisma.supplier.create({
      data: {
        organisationId, ...supplier,
        approvedById: supplier.status === 'APPROVED' ? person('compliance') : null,
        approvedAt: supplier.status === 'APPROVED' ? daysFromNow(-90) : null,
        createdBy: { id: person('sarah'), name: 'Sarah Mitchell' },
      },
    });
    suppliers.set(supplier.name, row.id);
  }

  let orderNumber = 0;
  for (const [index, plan] of DEMO_REQUESTS.entries()) {
    const careHomeId = homes.get(plan.home) as string;
    const request = await prisma.purchaseRequest.create({
      data: {
        organisationId, careHomeId, reference: `PR-${year}-${String(index + 1).padStart(4, '0')}`, title: plan.title, requestedById: person(plan.requester),
        status: plan.status, totalEstimate: total(plan.lines), budgetCategory: plan.category,
        submittedAt: plan.submittedDaysAgo ? daysFromNow(-plan.submittedDaysAgo) : null,
        approvedById: plan.approver ? person(plan.approver) : null, approvedAt: plan.approver && plan.submittedDaysAgo ? daysFromNow(-plan.submittedDaysAgo + 1) : null,
        decisionComments: plan.approver ? 'Approved.' : null, createdBy: { id: person(plan.requester), name: 'Demo user' },
        lines: { create: plan.lines.map((line) => ({ organisationId, description: line.description, quantity: line.quantity, unit: line.unit ?? null, unitPrice: line.unitPrice })) },
      },
    });
    if (!plan.order) continue;
    orderNumber++;
    const order = await prisma.purchaseOrder.create({
      data: {
        organisationId, careHomeId, reference: `PO-${year}-${String(orderNumber).padStart(4, '0')}`, requestId: request.id, supplierId: suppliers.get(plan.order.supplier) as string,
        status: plan.order.status, orderedAt: daysFromNow(-plan.order.sentDaysAgo), expectedAt: daysFromNow(plan.order.expectedInDays), total: total(plan.lines), createdById: person(plan.requester),
        createdBy: { id: person(plan.requester), name: 'Demo user' },
        lines: { create: plan.lines.map((line) => ({ organisationId, description: line.description, quantity: line.quantity, unit: line.unit ?? null, unitPrice: line.unitPrice })) },
      },
      include: { lines: { orderBy: { id: 'asc' } } },
    });
    // The created lines come back in no fixed order; match them to the plan by description.
    const lineFor = (description: string) => order.lines.find((line) => line.description === description);
    const received = new Map<string, number>();
    for (const delivery of plan.order.deliveries) {
      const entries = plan.lines.map((line, position) => ({ lineId: (lineFor(line.description) as { id: string }).id, description: line.description, quantity: delivery.quantities[position] ?? 0, issue: position === 0 ? (delivery.issue ?? null) : null }));
      for (const entry of entries) received.set(entry.lineId, (received.get(entry.lineId) ?? 0) + entry.quantity);
      await prisma.goodsReceipt.create({
        data: { organisationId, orderId: order.id, receivedAt: daysFromNow(-delivery.daysAgo), receivedById: person(plan.requester), lines: entries, hasDiscrepancy: !!delivery.issue, notes: delivery.issue ?? null },
      });
    }
    for (const [lineId, quantity] of received) await prisma.purchaseOrderLine.update({ where: { id: lineId }, data: { receivedQuantity: quantity } });
  }
  return { requests: DEMO_REQUESTS.length, orders: orderNumber };
}

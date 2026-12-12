import { CareMedicationStockService } from './care-medication-stock.service';

const user = { id: 'u1', name: 'Joseph', organisationId: 'org' } as never;

function build(stock: Partial<{ isControlled: boolean; quantity: number }> = {}) {
  const row = { id: 's1', organisationId: 'org', careHomeId: 'home', residentId: 'res', medicationId: 'med', isControlled: false, quantity: 10, unit: 'tablets', reorderLevel: null, ...stock };
  const transaction = {
    medicationStock: { findUniqueOrThrow: jest.fn().mockResolvedValue(row), update: jest.fn() },
    medicationStockMovement: { create: jest.fn() },
  };
  const prisma = {
    medicationStock: { findFirst: jest.fn().mockResolvedValue(row) },
    medicationStockMovement: { findMany: jest.fn().mockResolvedValue([]) },
    residentMedication: { findMany: jest.fn().mockResolvedValue([{ id: 'med', name: 'Morphine', dose: '10 mg' }]) },
    resident: { findMany: jest.fn().mockResolvedValue([{ id: 'res', firstName: 'A', lastName: 'B' }]) },
    user: { findFirst: jest.fn().mockResolvedValue({ id: 'w1', displayName: 'Nadia' }) },
    $transaction: jest.fn((callback: (tx: typeof transaction) => unknown) => callback(transaction)),
  };
  const access = { assertHome: jest.fn(), usersWithPermission: jest.fn().mockResolvedValue(['w1']) };
  const auditLog = { record: jest.fn() };
  return { service: new CareMedicationStockService(prisma as never, access as never, auditLog as never), transaction };
}

describe('medicine stock', () => {
  it('takes stock out and records the new balance in the ledger', async () => {
    const { service, transaction } = build();
    await service.move(user, 's1', { kind: 'USED', quantity: 4 });
    expect(transaction.medicationStock.update).toHaveBeenCalledWith({ where: { id: 's1' }, data: { quantity: 6 } });
    expect(transaction.medicationStockMovement.create).toHaveBeenCalledWith({ data: expect.objectContaining({ change: -4, balanceAfter: 6, kind: 'USED' }) });
  });

  it('refuses to take out more than is in stock', async () => {
    const { service } = build();
    await expect(service.move(user, 's1', { kind: 'DISPOSED', quantity: 11 })).rejects.toThrow('Only 10 tablets are in stock');
  });

  it('needs a second person for a controlled drug, who is someone else', async () => {
    const { service } = build({ isControlled: true });
    await expect(service.move(user, 's1', { kind: 'USED', quantity: 1 })).rejects.toThrow('second person');
    await expect(service.move(user, 's1', { kind: 'USED', quantity: 1, witnessUserId: 'u1' })).rejects.toThrow('someone else');
  });

  it('records the checker on a controlled drug movement', async () => {
    const { service, transaction } = build({ isControlled: true });
    await service.move(user, 's1', { kind: 'USED', quantity: 1, witnessUserId: 'w1' });
    expect(transaction.medicationStockMovement.create).toHaveBeenCalledWith({ data: expect.objectContaining({ witnessId: 'w1', witnessName: 'Nadia' }) });
  });

  it('sets the balance to the counted amount when it is corrected, and needs a reason', async () => {
    const { service, transaction } = build();
    await expect(service.move(user, 's1', { kind: 'ADJUSTED', quantity: 8 })).rejects.toThrow('why the count');
    await service.move(user, 's1', { kind: 'ADJUSTED', quantity: 8, reason: 'Recount' });
    expect(transaction.medicationStockMovement.create).toHaveBeenCalledWith({ data: expect.objectContaining({ change: -2, balanceAfter: 8 }) });
  });
});

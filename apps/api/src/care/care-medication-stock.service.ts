import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { MedicationStock } from '@growthplug-care/db';
import { STOCK_OUT_KINDS } from '@growthplug-care/shared-types';
import type { MedicationStockDetail, MedicationStockView, RequestUser, StockMovementKind, StockMovementView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CreateStockDto, ListStockDto, MoveStockDto } from './dto/medication-stock.dto';

const ENTITY = 'MedicationStock';
const MOVEMENT_LIMIT = 50;

/** How much of each medicine is in the home. Every change is a row in a ledger that is never edited, and controlled drugs need a second person. */
@Injectable()
export class CareMedicationStockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, query: ListStockDto): Promise<MedicationStockView[]> {
    const rows = await this.prisma.medicationStock.findMany({
      where: {
        ...scopeToOrganisation(user.organisationId as string, {}),
        ...this.access.homeFilter(user, 'medication:view'),
        ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
        ...(query.residentId ? { residentId: query.residentId } : {}),
        ...(query.controlledOnly === 'true' ? { isControlled: true } : {}),
      } as never,
      orderBy: [{ isControlled: 'desc' }, { createdAt: 'asc' }],
      take: 500,
    });
    return this.views(rows);
  }

  async detail(user: RequestUser, id: string): Promise<MedicationStockDetail> {
    const stock = await this.require(user, id, 'medication:view');
    const movements = await this.prisma.medicationStockMovement.findMany({ where: { stockId: id }, orderBy: { recordedAt: 'desc' }, take: MOVEMENT_LIMIT });
    return { ...(await this.views([stock]))[0], movements: movements.map((row): StockMovementView => ({ id: row.id, kind: row.kind as StockMovementKind, change: row.change, balanceAfter: row.balanceAfter, reason: row.reason, recordedByName: row.recordedByName, recordedAt: row.recordedAt.toISOString(), witnessName: row.witnessName })) };
  }

  async create(user: RequestUser, dto: CreateStockDto): Promise<MedicationStockView> {
    const medication = await this.prisma.residentMedication.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id: dto.medicationId }) });
    if (!medication) throw new NotFoundException('That medicine was not found.');
    this.access.assertHome(user, 'medication:configure', medication.careHomeId);
    if (await this.prisma.medicationStock.count({ where: { medicationId: medication.id } })) throw new BadRequestException('Stock is already being kept for that medicine.');
    const opening = dto.openingQuantity ?? 0;
    const witness = dto.isControlled && opening > 0 ? await this.witnessFor(user, medication.careHomeId, dto.witnessUserId) : null;
    const row = await this.prisma.medicationStock.create({
      data: { organisationId: user.organisationId as string, careHomeId: medication.careHomeId, residentId: medication.residentId, medicationId: medication.id, isControlled: dto.isControlled ?? false, unit: dto.unit?.trim() || 'tablets', reorderLevel: dto.reorderLevel ?? null, quantity: opening, createdBy: { id: user.id, name: user.name } },
    });
    if (opening > 0) {
      await this.prisma.medicationStockMovement.create({ data: { stockId: row.id, organisationId: row.organisationId, careHomeId: row.careHomeId, residentId: row.residentId, medicationId: row.medicationId, kind: 'RECEIVED', change: opening, balanceAfter: opening, reason: 'Opening count', recordedById: user.id, recordedByName: user.name, witnessId: witness?.id ?? null, witnessName: witness?.name ?? null } });
    }
    await this.auditLog.record(user, { action: 'care.medication.stock_started', entityType: ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { medication: medication.name, isControlled: row.isControlled, opening } });
    return (await this.views([row]))[0];
  }

  /** Receive, use, dispose of or correct stock. A controlled drug needs a second person for every change. */
  async move(user: RequestUser, id: string, dto: MoveStockDto): Promise<MedicationStockDetail> {
    const stock = await this.require(user, id, 'medication:create');
    const kind = dto.kind as StockMovementKind;
    if (kind === 'ADJUSTED' && !dto.reason?.trim()) throw new BadRequestException('Say why the count was corrected.');
    if (kind !== 'ADJUSTED' && dto.quantity < 1) throw new BadRequestException('Enter an amount of at least 1.');
    const witness = stock.isControlled ? await this.witnessFor(user, stock.careHomeId, dto.witnessUserId) : null;
    await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.medicationStock.findUniqueOrThrow({ where: { id } });
      const change = kind === 'ADJUSTED' ? dto.quantity - current.quantity : STOCK_OUT_KINDS.includes(kind) ? -dto.quantity : dto.quantity;
      const balanceAfter = current.quantity + change;
      if (balanceAfter < 0) throw new BadRequestException(`Only ${current.quantity} ${current.unit} are in stock.`);
      await transaction.medicationStock.update({ where: { id }, data: { quantity: balanceAfter } });
      await transaction.medicationStockMovement.create({ data: { stockId: id, organisationId: current.organisationId, careHomeId: current.careHomeId, residentId: current.residentId, medicationId: current.medicationId, kind, change, balanceAfter, reason: dto.reason?.trim() || null, recordedById: user.id, recordedByName: user.name, witnessId: witness?.id ?? null, witnessName: witness?.name ?? null } });
    });
    await this.auditLog.record(user, { action: `care.medication.stock_${kind.toLowerCase()}`, entityType: ENTITY, entityId: id, careHomeId: stock.careHomeId, metadata: { kind, quantity: dto.quantity, controlled: stock.isControlled, witness: witness?.name ?? null } });
    return this.detail(user, id);
  }

  private async require(user: RequestUser, id: string, key: 'medication:view' | 'medication:create'): Promise<MedicationStock> {
    const stock = await this.prisma.medicationStock.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id }) });
    if (!stock) throw new NotFoundException('That stock record was not found.');
    this.access.assertHome(user, key, stock.careHomeId);
    return stock;
  }

  private async witnessFor(user: RequestUser, careHomeId: string, witnessUserId?: string): Promise<{ id: string; name: string }> {
    if (!witnessUserId) throw new BadRequestException('A controlled drug needs a second person to check this. Choose who checked it.');
    if (witnessUserId === user.id) throw new BadRequestException('The person who checks must be someone else.');
    const allowed = await this.access.usersWithPermission(user.organisationId as string, 'medication:approve', careHomeId);
    if (!allowed.includes(witnessUserId)) throw new BadRequestException('That person is not allowed to check stock at this home.');
    const witness = await this.prisma.user.findFirst({ where: { id: witnessUserId, organisationId: user.organisationId as string }, select: { id: true, displayName: true } });
    if (!witness) throw new BadRequestException('That person was not found.');
    return { id: witness.id, name: witness.displayName };
  }

  private async views(rows: MedicationStock[]): Promise<MedicationStockView[]> {
    const [medications, residents] = await Promise.all([
      this.prisma.residentMedication.findMany({ where: { id: { in: rows.map((row) => row.medicationId) } }, select: { id: true, name: true, dose: true } }),
      this.prisma.resident.findMany({ where: { id: { in: [...new Set(rows.map((row) => row.residentId))] } }, select: { id: true, firstName: true, lastName: true } }),
    ]);
    const medicationById = new Map(medications.map((row) => [row.id, row]));
    const residentName = new Map(residents.map((row) => [row.id, `${row.firstName} ${row.lastName}`.trim()]));
    return rows.map((row) => ({
      id: row.id, medicationId: row.medicationId, medicationName: medicationById.get(row.medicationId)?.name ?? 'Medicine', dose: medicationById.get(row.medicationId)?.dose ?? null, residentId: row.residentId, residentName: residentName.get(row.residentId) ?? 'Resident', careHomeId: row.careHomeId,
      isControlled: row.isControlled, quantity: row.quantity, unit: row.unit, reorderLevel: row.reorderLevel, isLow: row.reorderLevel !== null && row.quantity <= row.reorderLevel,
    }));
  }
}

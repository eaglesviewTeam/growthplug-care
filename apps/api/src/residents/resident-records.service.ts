import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { hasPermission, type Paginated, type RequestUser, type ResidentContactView, type ResidentEntryView } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { RESIDENT_ENTITY } from './constants/resident.constants';
import { AddEntryDto, ContactDto, ListEntriesDto, UpdateContactDto } from './dto/resident.dto';
import { ResidentHistoryService } from './resident-history.service';
import { ResidentsService } from './residents.service';

const toContact = (row: { id: string; name: string; relationship: string | null; phone: string | null; email: string | null; isNextOfKin: boolean; isEmergencyContact: boolean; hasLastingPowerOfAttorney: boolean; powerOfAttorneyType: string | null; notes: string | null }): ResidentContactView => ({
  id: row.id,
  name: row.name,
  relationship: row.relationship,
  phone: row.phone,
  email: row.email,
  isNextOfKin: row.isNextOfKin,
  isEmergencyContact: row.isEmergencyContact,
  hasLastingPowerOfAttorney: row.hasLastingPowerOfAttorney,
  powerOfAttorneyType: row.powerOfAttorneyType,
  notes: row.notes,
});

/** The people around a resident, and the dated notes about them. Both need resident:edit in the home to change. */
@Injectable()
export class ResidentRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly residents: ResidentsService,
    private readonly history: ResidentHistoryService,
  ) {}

  // ── contacts ──────────────────────────────────────────────────────────────
  async addContact(user: RequestUser, residentId: string, dto: ContactDto): Promise<ResidentContactView> {
    const resident = await this.editableResident(user, residentId);
    const row = await this.prisma.residentContact.create({
      data: {
        organisationId: user.organisationId,
        residentId,
        name: dto.name.trim(),
        relationship: dto.relationship?.trim() || null,
        phone: dto.phone?.trim() || null,
        email: dto.email?.trim() || null,
        isNextOfKin: dto.isNextOfKin ?? false,
        isEmergencyContact: dto.isEmergencyContact ?? false,
        hasLastingPowerOfAttorney: dto.hasLastingPowerOfAttorney ?? false,
        powerOfAttorneyType: dto.hasLastingPowerOfAttorney ? (dto.powerOfAttorneyType ?? null) : null,
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.history.record(user, residentId, 'CONTACT_ADDED');
    await this.audit(user, 'resident.contact.added', resident);
    return toContact(row);
  }

  async updateContact(user: RequestUser, residentId: string, contactId: string, dto: UpdateContactDto): Promise<ResidentContactView> {
    const resident = await this.editableResident(user, residentId);
    const contact = await this.prisma.residentContact.findFirst({ where: { id: contactId, residentId, organisationId: user.organisationId } });
    if (!contact) throw new NotFoundException('Contact not found.');
    const text = (value: string | undefined) => (value === undefined ? undefined : value.trim() || null);
    const hasPowerOfAttorney = dto.hasLastingPowerOfAttorney ?? contact.hasLastingPowerOfAttorney;
    const row = await this.prisma.residentContact.update({
      where: { id: contactId },
      data: {
        name: dto.name?.trim(),
        relationship: text(dto.relationship),
        phone: text(dto.phone),
        email: text(dto.email),
        isNextOfKin: dto.isNextOfKin,
        isEmergencyContact: dto.isEmergencyContact,
        hasLastingPowerOfAttorney: dto.hasLastingPowerOfAttorney,
        powerOfAttorneyType: hasPowerOfAttorney ? (text(dto.powerOfAttorneyType) ?? contact.powerOfAttorneyType) : null,
        notes: text(dto.notes),
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.history.record(user, residentId, 'CONTACT_UPDATED');
    await this.audit(user, 'resident.contact.updated', resident);
    return toContact(row);
  }

  async removeContact(user: RequestUser, residentId: string, contactId: string): Promise<void> {
    const resident = await this.editableResident(user, residentId);
    const contact = await this.prisma.residentContact.findFirst({ where: { id: contactId, residentId, organisationId: user.organisationId } });
    if (!contact) throw new NotFoundException('Contact not found.');
    await this.prisma.residentContact.update({ where: { id: contactId }, data: { deletedAt: new Date(), deletedBy: CreatorHelper.resolve(user) } });
    await this.history.record(user, residentId, 'CONTACT_REMOVED');
    await this.audit(user, 'resident.contact.removed', resident);
  }

  // ── record entries (append only) ──────────────────────────────────────────
  /** Confidential entries are read only by people who may edit the record. */
  async listEntries(user: RequestUser, residentId: string, query: ListEntriesDto): Promise<Paginated<ResidentEntryView>> {
    const resident = await this.residents.requireRow(user, residentId);
    const canSeeConfidential = hasPermission(user.access, 'resident:edit', resident.careHomeId);
    const where = {
      residentId,
      organisationId: user.organisationId,
      ...(query.category ? { category: query.category } : {}),
      ...(canSeeConfidential ? {} : { isConfidential: false }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.residentRecordEntry.findMany({ where, orderBy: { occurredAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.residentRecordEntry.count({ where }),
    ]);
    await this.history.record(user, residentId, 'ENTRIES_VIEWED');
    const data = rows.map(toEntry);
    return Pagination.of(data, total, query) as unknown as Paginated<ResidentEntryView>;
  }

  async addEntry(user: RequestUser, residentId: string, dto: AddEntryDto): Promise<ResidentEntryView> {
    const resident = await this.editableResident(user, residentId);
    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : new Date();
    if (occurredAt.getTime() > Date.now() + 60_000) throw new ConflictException('An entry cannot be dated in the future.');
    const row = await this.prisma.residentRecordEntry.create({
      data: {
        organisationId: user.organisationId,
        residentId,
        category: dto.category,
        body: dto.body.trim(),
        authorId: user.id,
        authorName: user.name,
        occurredAt,
        isConfidential: dto.isConfidential ?? false,
      },
    });
    await this.history.record(user, residentId, 'ENTRY_ADDED', `Category: ${dto.category}`);
    await this.audit(user, 'resident.entry.added', resident);
    return toEntry(row);
  }

  private async editableResident(user: RequestUser, residentId: string) {
    const resident = await this.residents.requireRow(user, residentId);
    this.access.assertHome(user, 'resident:edit', resident.careHomeId);
    return resident;
  }

  /** The audit entry names the record by reference only. */
  private audit(user: RequestUser, action: string, resident: { id: string; careHomeId: string; reference: string }) {
    return this.auditLog.record(user, { action, entityType: RESIDENT_ENTITY, entityId: resident.id, careHomeId: resident.careHomeId, metadata: { reference: resident.reference } });
  }
}

function toEntry(row: { id: string; category: string; body: string; authorName: string; occurredAt: Date; isConfidential: boolean }): ResidentEntryView {
  return { id: row.id, category: row.category, body: row.body, authorName: row.authorName, occurredAt: row.occurredAt.toISOString(), isConfidential: row.isConfidential };
}

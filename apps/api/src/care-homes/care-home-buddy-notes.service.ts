import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { BuddyContactChannel, CareHomeBuddyNoteView, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { BUDDY_NOTES_LIMIT } from './constants/care-home.constants';
import type { AddBuddyNoteDto } from './dto/care-home-extras.dto';

/** What was sent to, or agreed with, the home's CQC inspection buddy, one line per contact. */
@Injectable()
export class CareHomeBuddyNotesService {
  constructor(private readonly prisma: PrismaService, private readonly access: AccessService, private readonly auditLog: AuditService) {}

  async list(user: RequestUser, careHomeId: string): Promise<CareHomeBuddyNoteView[]> {
    this.access.assertHome(user, 'careHome:view', careHomeId);
    await this.requireHome(user.organisationId, careHomeId);
    const rows = await this.prisma.careHomeInspectionBuddyNote.findMany({ where: scopeToOrganisation(user.organisationId, { careHomeId, deletedAt: null }), orderBy: [{ occurredOn: 'desc' }, { createdAt: 'desc' }], take: BUDDY_NOTES_LIMIT });
    return rows.map((row) => this.view(row));
  }

  async add(user: RequestUser, careHomeId: string, dto: AddBuddyNoteDto): Promise<CareHomeBuddyNoteView> {
    this.access.assertHome(user, 'careHome:edit', careHomeId);
    await this.requireHome(user.organisationId, careHomeId);
    const row = await this.prisma.careHomeInspectionBuddyNote.create({ data: { organisationId: user.organisationId, careHomeId, occurredOn: new Date(dto.occurredOn), channel: dto.channel, note: dto.note, authorId: user.id, authorName: user.name } });
    await this.auditLog.record(user, { action: 'care-home.buddy-note-added', entityType: 'CareHome', entityId: careHomeId, careHomeId });
    return this.view(row);
  }

  async remove(user: RequestUser, careHomeId: string, noteId: string): Promise<void> {
    this.access.assertHome(user, 'careHome:edit', careHomeId);
    const found = await this.prisma.careHomeInspectionBuddyNote.findFirst({ where: scopeToOrganisation(user.organisationId, { id: noteId, careHomeId, deletedAt: null }), select: { id: true } });
    if (!found) throw new NotFoundException('That note was not found.');
    await this.prisma.careHomeInspectionBuddyNote.update({ where: { id: noteId }, data: { deletedAt: new Date() } });
    await this.auditLog.record(user, { action: 'care-home.buddy-note-removed', entityType: 'CareHome', entityId: careHomeId, careHomeId });
  }

  private async requireHome(organisationId: string, careHomeId: string): Promise<void> {
    if (!(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(organisationId, { id: careHomeId }), select: { id: true } }))) throw new NotFoundException('Care home not found.');
  }

  private view(row: { id: string; occurredOn: Date; channel: string; note: string; authorName: string; createdAt: Date }): CareHomeBuddyNoteView {
    return { id: row.id, occurredOn: row.occurredOn.toISOString().slice(0, 10), channel: row.channel as BuddyContactChannel, note: row.note, authorName: row.authorName, createdAt: row.createdAt.toISOString() };
  }
}

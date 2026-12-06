import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { STANDARD_SHIFT_TEMPLATES, type RequestUser, type RotaSettingsView, type RotaShiftType, type ShiftTemplateView, type StaffingRequirements } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { RotaSettingsDto, ShiftTemplateDto, StaffingRequirementDto } from './dto/rota-staffing.dto';
import { RotaHomeService } from './rota-home.service';

const cleanSkills = (skills?: string[]) => (skills ?? []).map((skill) => skill.trim()).filter(Boolean);

/** What each home configures: working-time limits, shift templates and minimum staffing. */
@Injectable()
export class RotaSetupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly homes: RotaHomeService,
  ) {}

  async settings(user: RequestUser, careHomeId: string): Promise<RotaSettingsView> {
    await this.homes.require(user, 'rota:view', careHomeId);
    return this.homes.settings(careHomeId);
  }

  async saveSettings(user: RequestUser, careHomeId: string, dto: RotaSettingsDto): Promise<RotaSettingsView> {
    await this.homes.require(user, 'rota:configure', careHomeId);
    if (dto.geolocationEnabled && (dto.latitude == null || dto.longitude == null)) throw new BadRequestException('Give the home\'s latitude and longitude to check clocking locations.');
    const data = { ...dto, latitude: dto.latitude ?? null, longitude: dto.longitude ?? null, otherAbsenceTypes: cleanSkills(dto.otherAbsenceTypes) };
    await this.prisma.rotaSettings.upsert({ where: { careHomeId }, create: { ...data, careHomeId, organisationId: user.organisationId as string }, update: data });
    await this.auditLog.record(user, { action: 'rota.settings.changed', entityType: 'CareHome', entityId: careHomeId, careHomeId });
    return this.homes.settings(careHomeId);
  }

  async templates(user: RequestUser, careHomeId: string): Promise<ShiftTemplateView[]> {
    await this.homes.require(user, 'rota:view', careHomeId);
    const rows = await this.prisma.rotaShiftTemplate.findMany({ where: scopeToOrganisation(user.organisationId as string, { careHomeId }), orderBy: [{ startTime: 'asc' }, { name: 'asc' }] });
    return rows.map((row) => ({ id: row.id, name: row.name, shiftType: row.shiftType as RotaShiftType, startTime: row.startTime, endTime: row.endTime, breakMinutes: row.breakMinutes, requiredSkills: row.requiredSkills }));
  }

  async addStandardTemplates(user: RequestUser, careHomeId: string): Promise<ShiftTemplateView[]> {
    await this.homes.require(user, 'rota:configure', careHomeId);
    await this.prisma.rotaShiftTemplate.createMany({ data: STANDARD_SHIFT_TEMPLATES.map((template) => ({ ...template, careHomeId, organisationId: user.organisationId as string })), skipDuplicates: true });
    return this.templates(user, careHomeId);
  }

  async saveTemplate(user: RequestUser, careHomeId: string, dto: ShiftTemplateDto, id?: string): Promise<ShiftTemplateView[]> {
    await this.homes.require(user, 'rota:configure', careHomeId);
    const data = { ...dto, name: dto.name.trim(), requiredSkills: cleanSkills(dto.requiredSkills) };
    if (await this.prisma.rotaShiftTemplate.count({ where: { careHomeId, name: data.name, ...(id ? { id: { not: id } } : {}) } })) throw new ConflictException('This home already has a template with that name.');
    if (id) await this.requireRow('rotaShiftTemplate', user, careHomeId, id);
    if (id) await this.prisma.rotaShiftTemplate.update({ where: { id }, data });
    else await this.prisma.rotaShiftTemplate.create({ data: { ...data, careHomeId, organisationId: user.organisationId as string } });
    return this.templates(user, careHomeId);
  }

  async removeTemplate(user: RequestUser, careHomeId: string, id: string): Promise<ShiftTemplateView[]> {
    await this.homes.require(user, 'rota:configure', careHomeId);
    await this.requireRow('rotaShiftTemplate', user, careHomeId, id);
    await this.prisma.rotaShiftTemplate.delete({ where: { id } });
    return this.templates(user, careHomeId);
  }

  async requirements(user: RequestUser, careHomeId: string): Promise<StaffingRequirements> {
    await this.homes.require(user, 'rota:view', careHomeId);
    const [rows, departments, residents] = await Promise.all([
      this.prisma.staffingRequirement.findMany({ where: scopeToOrganisation(user.organisationId as string, { careHomeId }), orderBy: [{ shiftType: 'asc' }] }),
      this.prisma.department.findMany({ where: { organisationId: user.organisationId as string, careHomeId }, select: { id: true, name: true } }),
      this.prisma.resident.count({ where: { organisationId: user.organisationId as string, careHomeId, status: 'ADMITTED' } }),
    ]);
    const names = new Map(departments.map((row) => [row.id, row.name]));
    return { residents, requirements: rows.map((row) => ({ id: row.id, departmentId: row.departmentId, departmentName: row.departmentId ? names.get(row.departmentId) ?? null : null, shiftType: row.shiftType as RotaShiftType, minimumStaff: row.minimumStaff, requiredSkills: row.requiredSkills, rationale: row.rationale })) };
  }

  async saveRequirement(user: RequestUser, careHomeId: string, dto: StaffingRequirementDto, id?: string): Promise<StaffingRequirements> {
    await this.homes.require(user, 'rota:configure', careHomeId);
    if (dto.departmentId && !(await this.prisma.department.count({ where: { id: dto.departmentId, careHomeId } }))) throw new BadRequestException('That department is not in this home.');
    const data = { departmentId: dto.departmentId ?? null, shiftType: dto.shiftType, minimumStaff: dto.minimumStaff, requiredSkills: cleanSkills(dto.requiredSkills), rationale: dto.rationale?.trim() || null };
    if (await this.prisma.staffingRequirement.count({ where: { careHomeId, departmentId: data.departmentId, shiftType: data.shiftType, ...(id ? { id: { not: id } } : {}) } })) throw new ConflictException('There is already a requirement for that shift and department.');
    if (id) await this.requireRow('staffingRequirement', user, careHomeId, id);
    const row = id ? await this.prisma.staffingRequirement.update({ where: { id }, data }) : await this.prisma.staffingRequirement.create({ data: { ...data, careHomeId, organisationId: user.organisationId as string } });
    await this.auditLog.record(user, { action: 'rota.requirement.saved', entityType: 'StaffingRequirement', entityId: row.id, careHomeId, metadata: { minimumStaff: row.minimumStaff } });
    return this.requirements(user, careHomeId);
  }

  async removeRequirement(user: RequestUser, careHomeId: string, id: string): Promise<StaffingRequirements> {
    await this.homes.require(user, 'rota:configure', careHomeId);
    await this.requireRow('staffingRequirement', user, careHomeId, id);
    await this.prisma.staffingRequirement.delete({ where: { id } });
    await this.auditLog.record(user, { action: 'rota.requirement.removed', entityType: 'StaffingRequirement', entityId: id, careHomeId });
    return this.requirements(user, careHomeId);
  }

  private async requireRow(model: 'rotaShiftTemplate' | 'staffingRequirement', user: RequestUser, careHomeId: string, id: string) {
    const where = scopeToOrganisation(user.organisationId as string, { id, careHomeId });
    const found = model === 'rotaShiftTemplate' ? await this.prisma.rotaShiftTemplate.count({ where }) : await this.prisma.staffingRequirement.count({ where });
    if (!found) throw new NotFoundException('Not found.');
  }
}

import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { CareJourney, RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { CareJourneyService } from './care-journey.service';
import { CareResidentService } from './care-resident.service';
import { CARE_ACCESS_ACTIONS, PLANNABLE_RESIDENT_STATUSES } from './constants/care.constants';
import { DiagnosisDto, MedicationDto } from './dto/care-journey.dto';

const date = (value?: string) => (value ? new Date(value) : null);

/** Diagnoses and medication records. Changing them needs clinical:edit, so carers cannot alter them. */
@Injectable()
export class CareMedicalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
    private readonly residents: CareResidentService,
    private readonly journeys: CareJourneyService,
  ) {}

  async saveDiagnosis(user: RequestUser, residentId: string, dto: DiagnosisDto, id?: string): Promise<CareJourney> {
    const resident = await this.require(user, residentId);
    const data = { condition: dto.condition.trim(), diagnosedOn: date(dto.diagnosedOn), notes: dto.notes?.trim() || null, isActive: dto.isActive ?? true };
    if (id) {
      if (!(await this.prisma.residentDiagnosis.count({ where: { id, residentId } }))) throw new NotFoundException('Diagnosis not found.');
      await this.prisma.residentDiagnosis.update({ where: { id }, data: { ...data, updatedBy: CreatorHelper.resolve(user) } });
    } else await this.prisma.residentDiagnosis.create({ data: { ...data, organisationId: resident.organisationId, careHomeId: resident.careHomeId, residentId, createdBy: CreatorHelper.resolve(user) } });
    return this.done(user, resident, 'care.diagnosis.saved');
  }

  async addMedication(user: RequestUser, residentId: string, dto: MedicationDto): Promise<CareJourney> {
    const resident = await this.require(user, residentId);
    await this.prisma.residentMedication.create({
      data: { organisationId: resident.organisationId, careHomeId: resident.careHomeId, residentId, name: dto.name.trim(), dose: dto.dose?.trim() || null, route: dto.route?.trim() || null, frequency: dto.frequency?.trim() || null, reason: dto.reason?.trim() || null, prescriber: dto.prescriber?.trim() || null, startDate: date(dto.startDate), createdBy: CreatorHelper.resolve(user) },
    });
    return this.done(user, resident, 'care.medication.added');
  }

  /** Medicines are stopped, never deleted; a change of dose is a stop followed by a new entry. */
  async stopMedication(user: RequestUser, residentId: string, id: string, reason: string): Promise<CareJourney> {
    const resident = await this.require(user, residentId);
    const row = await this.prisma.residentMedication.findFirst({ where: { id, residentId } });
    if (!row) throw new NotFoundException('Medication not found.');
    if (row.stoppedAt) throw new ConflictException('This medicine is already stopped.');
    await this.prisma.residentMedication.update({ where: { id }, data: { stoppedAt: new Date(), stopReason: reason.trim(), updatedBy: CreatorHelper.resolve(user) } });
    return this.done(user, resident, 'care.medication.stopped');
  }

  private require(user: RequestUser, residentId: string) {
    return this.residents.require(user, residentId, 'clinical:edit', PLANNABLE_RESIDENT_STATUSES);
  }

  private async done(user: RequestUser, resident: { id: string; careHomeId: string }, action: string) {
    await this.auditLog.record(user, { action, entityType: 'Resident', entityId: resident.id, careHomeId: resident.careHomeId });
    await this.residents.log(user, resident.id, CARE_ACCESS_ACTIONS.medicalChanged);
    return this.journeys.journey(user, resident.id);
  }
}

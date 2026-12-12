import type { CareResponseRef, CareResponseStatus, DiagnosisView, MedicationView } from '@growthplug-care/shared-types';
import type { ResidentDiagnosis, ResidentMedication } from '@growthplug-care/db';

const day = (value: Date | null) => value?.toISOString().slice(0, 10) ?? null;

export function toResponseRef(row: { id: string; status: string; submittedAt: Date; submittedById?: string | null; submittedByName: string }): CareResponseRef {
  return { id: row.id, status: row.status as CareResponseStatus, submittedAt: row.submittedAt.toISOString(), submittedById: row.submittedById ?? null, submittedByName: row.submittedByName };
}

export function toDiagnosis(row: ResidentDiagnosis): DiagnosisView {
  return { id: row.id, condition: row.condition, diagnosedOn: day(row.diagnosedOn), notes: row.notes, isActive: row.isActive };
}

export function toMedication(row: ResidentMedication): MedicationView {
  return { id: row.id, name: row.name, dose: row.dose, route: row.route, frequency: row.frequency, reason: row.reason, prescriber: row.prescriber, startDate: day(row.startDate), stoppedAt: row.stoppedAt?.toISOString() ?? null, stopReason: row.stopReason };
}

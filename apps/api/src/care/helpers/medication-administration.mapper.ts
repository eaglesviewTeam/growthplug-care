import type { MedicationAdministration, MedicationSchedule } from '@growthplug-care/db';
import type { DoseOutcome, DoseReason, DoseRecordView, MedicationScheduleView } from '@growthplug-care/shared-types';

const day = (value: Date | null) => value?.toISOString().slice(0, 10) ?? null;

export function toDoseRecord(row: MedicationAdministration, supersededIds: Set<string>): DoseRecordView {
  return {
    id: row.id,
    outcome: row.outcome as DoseOutcome,
    reason: row.reason as DoseReason | null,
    note: row.note,
    doseGiven: row.doseGiven,
    effect: row.effect,
    dueAt: row.dueAt?.toISOString() ?? null,
    recordedAt: row.recordedAt.toISOString(),
    recordedById: row.recordedById,
    recordedByName: row.recordedByName,
    witnessName: row.witnessName,
    isLate: row.isLate,
    isLateEntry: row.isLateEntry,
    correctsId: row.correctsId,
    correctionReason: row.correctionReason,
    isSuperseded: supersededIds.has(row.id),
  };
}

export function toScheduleView(row: MedicationSchedule, names: { medicationName: string; dose: string | null; residentName: string }): MedicationScheduleView {
  return {
    id: row.id,
    medicationId: row.medicationId,
    medicationName: names.medicationName,
    dose: names.dose,
    residentId: row.residentId,
    residentName: names.residentName,
    careHomeId: row.careHomeId,
    times: row.times,
    isAsNeeded: row.isAsNeeded,
    minGapMinutes: row.minGapMinutes,
    maxPerDay: row.maxPerDay,
    requiresWitness: row.requiresWitness,
    beforeMinutes: row.beforeMinutes,
    afterMinutes: row.afterMinutes,
    missedAfterMinutes: row.missedAfterMinutes,
    startsOn: day(row.startsOn),
    endsOn: day(row.endsOn),
    isActive: row.isActive,
  };
}

import { renderMedicationChartPdf } from './medication-chart-pdf.helper';

describe('renderMedicationChartPdf', () => {
  it('makes a PDF with and without doses', async () => {
    const base = { residentId: 'r', residentName: 'A Resident', from: '2026-12-07', to: '2026-12-13', timezone: 'Europe/London', asNeededRecords: [] };
    const dose = { key: 'k', scheduleId: 's', medicationId: 'm', medicationName: 'Metformin', dose: '500 mg', route: null, residentId: 'r', residentName: 'A Resident', careHomeId: 'h', dueAt: '2026-12-13T08:00:00Z', status: 'REFUSED' as const, requiresWitness: false, record: { id: 'x', outcome: 'REFUSED' as const, reason: 'DOES_NOT_WANT' as const, note: null, doseGiven: null, effect: null, dueAt: null, recordedAt: '2026-12-13T08:05:00Z', recordedById: 'u1', recordedByName: 'Carer', witnessName: null, isLate: false, isLateEntry: false, correctsId: null, correctionReason: null, isSuperseded: false } };
    for (const doses of [[], [dose]]) {
      const pdf = await renderMedicationChartPdf({ organisationName: 'Org', homeName: 'Home', chart: { ...base, doses }, printedBy: 'Manager', printedAt: new Date() });
      expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    }
  });
});

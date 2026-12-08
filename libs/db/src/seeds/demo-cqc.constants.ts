/**
 * Demo links between requirements and the platform framework items (see PLATFORM_FRAMEWORKS in shared-types). Check any
 * wording against CQC's current published framework before relying on it.
 */
/** Links for each DEMO_REQUIREMENTS entry, by title: quality statement, KLOE and regulation references. */
export const DEMO_REQUIREMENT_LINKS: Record<string, { statements: string[]; kloes: string[]; regulations: string[] }> = {
  'Fire safety arrangements': { statements: ['S5'], kloes: ['S2'], regulations: ['Regulation 15'] },
  'Safe medicines management': { statements: ['S8'], kloes: ['S4'], regulations: ['Regulation 12'] },
  'Staff recruitment checks': { statements: ['S6'], kloes: ['S3'], regulations: ['Regulation 19'] },
  'Complaints handling': { statements: ['R4'], kloes: ['R2'], regulations: ['Regulation 16'] },
  'Governance and oversight': { statements: ['W5'], kloes: ['W2'], regulations: ['Regulation 17'] },
  'Infection prevention and control audit': { statements: ['S7'], kloes: ['S5'], regulations: ['Regulation 12'] },
  'Dignity and respect in daily care': { statements: ['C1'], kloes: ['C3'], regulations: ['Regulation 10'] },
  'Person-centred care plans': { statements: ['R1'], kloes: ['R1'], regulations: ['Regulation 9'] },
  'Consent to care and treatment': { statements: ['E6'], kloes: ['E6'], regulations: ['Regulation 11'] },
  'Nutrition and hydration': { statements: ['E2'], kloes: ['E3'], regulations: ['Regulation 14'] },
  'Safeguarding adults procedures': { statements: ['S3'], kloes: ['S1'], regulations: ['Regulation 13'] },
  'Staff training and competence': { statements: ['S6', 'E3'], kloes: ['E2'], regulations: ['Regulation 18'] },
  'Duty of candour': { statements: ['W1', 'R4'], kloes: ['W1'], regulations: ['Regulation 20'] },
  'Premises and equipment safety': { statements: ['S5'], kloes: ['S2'], regulations: ['Regulation 15'] },
  'Staff wellbeing and engagement': { statements: ['C5', 'W2'], kloes: ['W3'], regulations: [] },
};

import type { CqcDomain, CqcOverviewRegulation, CqcRating } from '@growthplug-care/shared-types';

export const CQC_REPORT_MARGIN = 50;
export const CQC_REPORT_HEADER_HEIGHT = 118;

export const CQC_REPORT_COLOURS = {
  ink: '#0b1b4a',
  text: '#222b45',
  muted: '#5f6a8c',
  brand: '#1a52e8',
  line: '#dde3f2',
  soft: '#f5f7fc',
  white: '#ffffff',
  headerMuted: '#b9c6ef',
  good: '#1f7a4d',
  warn: '#a35f00',
  bad: '#b3261e',
  neutral: '#7a839e',
} as const;

export const CQC_REPORT_RATING_COLOURS: Record<CqcRating, string> = {
  OUTSTANDING: '#1a52e8',
  GOOD: CQC_REPORT_COLOURS.good,
  REQUIRES_IMPROVEMENT: CQC_REPORT_COLOURS.warn,
  INADEQUATE: CQC_REPORT_COLOURS.bad,
};

export const CQC_REPORT_DOMAIN_LABELS: Record<CqcDomain, string> = { SAFE: 'Safe', EFFECTIVE: 'Effective', CARING: 'Caring', RESPONSIVE: 'Responsive', WELL_LED: 'Well-led' };

export const CQC_REPORT_POSITIONS: Record<CqcOverviewRegulation['position'], { label: string; colour: string }> = {
  COMPLIANT: { label: 'Compliant', colour: CQC_REPORT_COLOURS.good },
  GAPS: { label: 'Gaps', colour: CQC_REPORT_COLOURS.warn },
  BREACH: { label: 'Breach', colour: CQC_REPORT_COLOURS.bad },
  NOT_ASSESSED: { label: 'Not assessed', colour: CQC_REPORT_COLOURS.neutral },
};

export const CQC_REPORT_DISCLAIMER = 'Ratings in this report are indicative, worked out from your own inspections and compliance register. They are not a CQC judgement.';

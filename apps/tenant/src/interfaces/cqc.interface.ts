import type { CqcDomain } from '@growthplug-care/shared-types';

export interface ComplianceMetric {
  key: string;
  label: string;
  value: string | number;
  purpose: string;
  tone?: 'g' | 'a' | 'r' | 'b';
  href: string;
}

/** A requirement's optional CQC mapping, as edited on the Add and Edit forms. */
export interface CqcMappingState {
  cqcDomains: CqcDomain[];
  qualityStatementIds: string[];
  kloeIds: string[];
  regulationIds: string[];
}

export interface CqcMappingFieldsProps {
  value: CqcMappingState;
  onChange: (next: CqcMappingState) => void;
}

/** Which kind of framework item a requirement maps to. "NONE" means not applicable. */
export type AssessmentMode = 'STATEMENTS' | 'KLOES' | 'BOTH' | 'NONE';

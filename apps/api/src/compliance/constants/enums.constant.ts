import { CQC_DOMAINS as DOMAINS, CQC_RATINGS as RATINGS, COMPLIANCE_FREQUENCIES as FREQUENCIES, COMPLIANCE_SOURCES as SOURCES, COMPLIANCE_STATUSES as STATUSES, RISK_LEVELS as RISKS } from '@growthplug-care/shared-types';

/** Mutable copies for class-validator's @IsIn, which does not accept readonly tuples. */
export const COMPLIANCE_FREQUENCIES: string[] = [...FREQUENCIES];
export const COMPLIANCE_SOURCES: string[] = [...SOURCES];
export const COMPLIANCE_STATUSES: string[] = [...STATUSES];
export const CQC_DOMAIN_VALUES: string[] = [...DOMAINS];
export const CQC_RATING_VALUES: string[] = [...RATINGS];
export const RISK_LEVELS: string[] = [...RISKS];
export const APPLICABILITY_LEVELS: string[] = ['ORGANISATION', 'REGION', 'CARE_HOME', 'DEPARTMENT'];

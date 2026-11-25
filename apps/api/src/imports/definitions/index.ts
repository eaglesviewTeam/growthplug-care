import type { ImportEntity } from '@growthplug-care/shared-types';
import type { ImportDefinition } from '../interfaces/import-definition.interface';
import { ACTIONS_DEFINITION } from './actions.definition';
import { AUDIT_TEMPLATES_DEFINITION } from './audit-templates.definition';
import { CARE_HOMES_DEFINITION } from './care-homes.definition';
import { COMPLAINTS_DEFINITION } from './complaints.definition';
import { COMPLIANCE_DEFINITION } from './compliance.definition';
import { DOCUMENTS_DEFINITION } from './documents.definition';
import { INCIDENTS_DEFINITION } from './incidents.definition';
import { REGIONS_DEFINITION } from './regions.definition';
import { RISKS_DEFINITION } from './risks.definition';
import { TRAINING_DEFINITION } from './training.definition';
import { USERS_DEFINITION } from './users.definition';

export const IMPORT_DEFINITIONS: Record<ImportEntity, ImportDefinition> = {
  REGIONS: REGIONS_DEFINITION,
  CARE_HOMES: CARE_HOMES_DEFINITION,
  USERS: USERS_DEFINITION,
  COMPLIANCE: COMPLIANCE_DEFINITION,
  AUDIT_TEMPLATES: AUDIT_TEMPLATES_DEFINITION,
  ACTIONS: ACTIONS_DEFINITION,
  RISKS: RISKS_DEFINITION,
  INCIDENTS: INCIDENTS_DEFINITION,
  COMPLAINTS: COMPLAINTS_DEFINITION,
  DOCUMENTS: DOCUMENTS_DEFINITION,
  TRAINING: TRAINING_DEFINITION,
};

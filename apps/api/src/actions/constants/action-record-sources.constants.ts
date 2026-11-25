import type { CorrectiveActionSource, PermissionKey } from '@growthplug-care/shared-types';

/** The Phase 3 records a corrective action can be raised from, and where to open them. */
export interface ActionRecordSource {
  /** Prisma delegate that holds the record. */
  model: 'incident' | 'safeguardingCase' | 'risk' | 'complaint';
  viewPermission: PermissionKey;
  /** Path of the record's page; the id is appended as `?id=`. */
  path: string;
  /** Safeguarding actions never repeat the concern on the action, only its reference. */
  hideTitle: boolean;
}

export const ACTION_RECORD_SOURCES: Partial<Record<CorrectiveActionSource, ActionRecordSource>> = {
  INCIDENT: { model: 'incident', viewPermission: 'incident:view', path: '/incidents/detail/', hideTitle: false },
  SAFEGUARDING: { model: 'safeguardingCase', viewPermission: 'safeguarding:view', path: '/safeguarding/detail/', hideTitle: true },
  RISK: { model: 'risk', viewPermission: 'risk:view', path: '/risks/detail/', hideTitle: false },
  COMPLAINT: { model: 'complaint', viewPermission: 'complaint:view', path: '/complaints/detail/', hideTitle: false },
};

import { NOTIFICATION_CATEGORY_INFO, type NotificationCategory } from '@growthplug-care/shared-types';
import { NOTIFICATION_CATEGORY_RULES } from '../constants/notification-category-rules.constants';

/** Which kind of notification a `type` string belongs to. */
export function categoryForType(type: string): NotificationCategory {
  return NOTIFICATION_CATEGORY_RULES.find((rule) => rule.pattern.test(type))?.category ?? 'system';
}

/** The subset of `types` that belong to one category, so a list can be filtered in the database. */
export function typesInCategory(types: string[], category: NotificationCategory): string[] {
  return types.filter((type) => categoryForType(type) === category);
}

export interface StoredPreference {
  inApp: boolean;
  email: boolean;
}

export interface ResolvedChannels {
  inApp: boolean;
  email: boolean;
}

/** What to send for one category: locked categories always reach the app; unset choices fall back to the defaults. */
export function resolveChannels(category: NotificationCategory, preference: StoredPreference | null | undefined): ResolvedChannels {
  const info = NOTIFICATION_CATEGORY_INFO[category];
  return {
    inApp: info.locked ? true : (preference?.inApp ?? true),
    email: preference?.email ?? info.defaultEmail,
  };
}

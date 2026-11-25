'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/auth.store';
import { services } from './api';
import { usePermission } from './usePermission';

export interface UserChoice {
  value: string;
  label: string;
}

/**
 * People to pick from in a form. Needs user:view; without it the only choice is the signed-in person,
 * and the server still checks every choice that is sent.
 */
export function useUserChoices(): UserChoice[] {
  const canView = usePermission('user:view');
  const profile = useAuthStore((state) => state.profile);
  const [choices, setChoices] = useState<UserChoice[]>([]);

  useEffect(() => {
    if (!canView) return;
    services.users
      .list(OPTIONS_QUERY)
      .then((result) => setChoices(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED').map((person) => ({ value: person.id, label: person.displayName }))))
      .catch(() => undefined);
  }, [canView]);

  if (canView) return choices;
  return profile ? [{ value: profile.id, label: `${profile.displayName} (me)` }] : [];
}

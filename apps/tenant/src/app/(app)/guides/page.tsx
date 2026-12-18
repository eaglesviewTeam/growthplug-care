'use client';

import { useMemo } from 'react';
import { hasPermission } from '@growthplug-care/shared-types';
import { PageHeader, ProductGuideViewer } from '@growthplug-care/shared-ui';
import { TENANT_GUIDES } from '../../../constants/guides';
import { useAuthStore } from '../../../store/auth.store';

/** Everyone sees the care staff guide; the manager and administrator guides show only to people whose role uses them. */
export default function GuidesPage() {
  const profile = useAuthStore((state) => state.profile);
  const guides = useMemo(
    () => TENANT_GUIDES.filter((entry) => !entry.anyOf || (profile ? entry.anyOf.some((key) => hasPermission(profile.access, key)) : false)).map((entry) => entry.guide),
    [profile],
  );
  return (
    <>
      <PageHeader title="Product guide" subtitle="Step-by-step help for the things you do in GrowthPlug Care." />
      <ProductGuideViewer guides={guides} title="GrowthPlug Care" />
    </>
  );
}

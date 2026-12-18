'use client';

import { useEffect, useMemo, useState } from 'react';
import { hasPermission, type ProductGuideMedia } from '@growthplug-care/shared-types';
import { PageHeader, ProductGuideViewer } from '@growthplug-care/shared-ui';
import { TENANT_GUIDES } from '../../../constants/guides';
import { services } from '../../../lib/api';
import { useAuthStore } from '../../../store/auth.store';

const loadImage = (id: string) => services.productGuide.image(id);

/** Everyone sees the care staff guide; the manager and administrator guides show only to people whose role uses them. */
export default function GuidesPage() {
  const profile = useAuthStore((state) => state.profile);
  const [media, setMedia] = useState<ProductGuideMedia | undefined>();
  // Screenshots and edited wording are a bonus: if they cannot load, the built-in guide still reads fine.
  useEffect(() => { services.productGuide.media().then(setMedia).catch(() => undefined); }, []);
  const guides = useMemo(
    () => TENANT_GUIDES.filter((entry) => !entry.anyOf || (profile ? entry.anyOf.some((key) => hasPermission(profile.access, key)) : false)).map((entry) => entry.guide),
    [profile],
  );
  return (
    <>
      <PageHeader title="Product guide" subtitle="Step-by-step help for the things you do in GrowthPlug Care." />
      <ProductGuideViewer guides={guides} title="GrowthPlug Care" media={media} loadImage={loadImage} />
    </>
  );
}

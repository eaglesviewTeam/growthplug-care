'use client';

import { useEffect, useState } from 'react';
import type { ProductGuideMedia } from '@growthplug-care/shared-types';
import { PageHeader, ProductGuideViewer, type ProductGuideEditorActions } from '@growthplug-care/shared-ui';
import { PLATFORM_ADMIN_GUIDE } from '../../../constants/guides/platform-admin.guide';
import { services } from '../../../lib/api';

const GUIDES = [PLATFORM_ADMIN_GUIDE];
const loadImage = (id: string) => services.productGuide.image(id);

/** Platform admins can always edit: any platform account may add screenshots and reword a section. */
const EDITOR: ProductGuideEditorActions = {
  addImage: (guideKey, sectionId, file) => {
    const form = new FormData();
    form.append('guideKey', guideKey);
    form.append('sectionId', sectionId);
    form.append('file', file);
    return services.productGuide.addImage(form);
  },
  updateImage: (id, change) => services.productGuide.updateImage(id, change),
  removeImage: async (id) => { await services.productGuide.removeImage(id); },
  saveSection: (guideKey, sectionId, text) => services.productGuide.saveSection(guideKey, sectionId, text),
  resetSection: async (guideKey, sectionId) => { await services.productGuide.resetSection(guideKey, sectionId); },
};

export default function GuidesPage() {
  const [media, setMedia] = useState<ProductGuideMedia | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    services.productGuide.media().then(setMedia).catch(() => { setError('Screenshots and edited wording could not be loaded, so editing is switched off. Refresh to try again.'); });
  }, []);
  return (
    <>
      <PageHeader title="Product guide" subtitle="Step-by-step help for running the platform. Use Edit to add screenshots or reword a section." />
      {error ? <p role="alert" className="field-error">{error}</p> : null}
      {media || error ? <ProductGuideViewer guides={GUIDES} title="GrowthPlug Care platform" media={media ?? undefined} loadImage={loadImage} editor={media ? EDITOR : undefined} /> : <div className="skeleton" style={{ height: 240 }} aria-busy="true" />}
    </>
  );
}

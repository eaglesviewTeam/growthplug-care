'use client';

import { PageHeader, ProductGuideViewer } from '@growthplug-care/shared-ui';
import { PLATFORM_ADMIN_GUIDE } from '../../../constants/guides/platform-admin.guide';

const GUIDES = [PLATFORM_ADMIN_GUIDE];

export default function GuidesPage() {
  return (
    <>
      <PageHeader title="Product guide" subtitle="Step-by-step help for running the platform." />
      <ProductGuideViewer guides={GUIDES} title="GrowthPlug Care platform" />
    </>
  );
}

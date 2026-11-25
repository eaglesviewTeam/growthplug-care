'use client';

import Link from 'next/link';
import { PageHeader } from '@growthplug-care/shared-ui';
import { NotificationPreferencesCard } from '../../../components/notifications/NotificationPreferencesCard';

export default function NotificationSettingsPage() {
  return (
    <>
      <PageHeader title="Notification settings" subtitle="Choose how GrowthPlug Care keeps you informed." actions={<Link href="/notifications/" className="btn">Back to notifications</Link>} />
      <NotificationPreferencesCard />
    </>
  );
}

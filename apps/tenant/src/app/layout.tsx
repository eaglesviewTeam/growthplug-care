import type { Metadata, Viewport } from 'next';
import { PreferencesBootstrap, ToastHost } from '@growthplug-care/shared-ui';
import './globals.css';

export const metadata: Metadata = {
  title: 'GrowthPlug Care',
  description: 'Every Operation. Every Standard. Every Day.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <PreferencesBootstrap />
        {children}
        <ToastHost />
      </body>
    </html>
  );
}

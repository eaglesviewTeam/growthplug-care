import type { Metadata, Viewport } from 'next';
import { PreferencesBootstrap, ToastHost } from '@growthplug-care/shared-ui';
import './globals.css';

export const metadata: Metadata = { title: 'GrowthPlug Care – Platform', description: 'Platform operator console' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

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

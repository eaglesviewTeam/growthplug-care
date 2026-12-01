import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { PreferencesBootstrap, ToastHost } from '@growthplug-care/shared-ui';
import './globals.css';

/** Brand typeface: Plus Jakarta Sans, 400/500 for text, 800 for headings (brand guidelines, Typography). */
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], style: ['normal', 'italic'], variable: '--font-jakarta', display: 'swap' });

export const metadata: Metadata = {
  title: 'GrowthPlug Care',
  description: 'Enabling New Possibilities',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={jakarta.variable}>
      <body>
        <PreferencesBootstrap />
        {children}
        <ToastHost />
      </body>
    </html>
  );
}

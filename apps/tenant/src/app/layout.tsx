import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { PreferencesBootstrap, ToastHost } from '@growthplug-care/shared-ui';
import './globals.css';

/** Brand typeface: Plus Jakarta Sans, 400/500 for text, 800 for headings (brand guidelines, Typography). */
/* Self-hosted (variable weight 200 to 800, Latin) so builds do not depend on reaching Google Fonts. */
const jakarta = localFont({
  src: [
    { path: './fonts/plus-jakarta-sans-latin.woff2', weight: '200 800', style: 'normal' },
    { path: './fonts/plus-jakarta-sans-latin-italic.woff2', weight: '200 800', style: 'italic' },
  ],
  variable: '--font-jakarta',
  display: 'swap',
});

/** Used only for the italic accent words on the landing page headings. Self-hosted, Latin only. */
const fraunces = localFont({
  src: [{ path: './fonts/fraunces-latin-italic.woff2', weight: '400 500', style: 'italic' }],
  variable: '--font-fraunces',
  preload: false,
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'GrowthPlug Care',
  description: 'Enabling New Possibilities',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${jakarta.variable} ${fraunces.variable}`}>
      <body>
        <PreferencesBootstrap />
        {children}
        <ToastHost />
      </body>
    </html>
  );
}

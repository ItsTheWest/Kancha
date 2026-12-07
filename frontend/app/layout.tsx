import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed } from 'next/font/google';
import type { ReactNode } from 'react';
import { ProveedorToast } from './componentes/ui/toast-deportivo';
import './globals.css';

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['700', '800'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Kancha · Plataforma Deportiva',
  description: 'Gestión y administración para clubes deportivos',
  applicationName: 'Kancha',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Kancha',
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={barlowCondensed.variable}>
      <head>
        <link rel="icon" href="/kancha-k.png" type="image/png" />
        <link rel="apple-touch-icon" href="/kancha-k.png" />
      </head>
      <body>
        <ProveedorToast>{children}</ProveedorToast>
      </body>
    </html>
  );
}

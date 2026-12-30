import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: {
    default: 'QinComic',
    template: '%s · QinComic',
  },
  description: 'Đọc · Viết · Thư giãn — nền tảng truyện QinComic',
  applicationName: 'QinComic',
  manifest: '/site.webmanifest',
  icons: {
    icon: [{ url: '/brand/qincomic-logo.png?v=2', type: 'image/png' }],
    apple: [{ url: '/brand/qincomic-logo.png?v=2', type: 'image/png' }],
  },
  themeColor: '#FFF6EC',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="light">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

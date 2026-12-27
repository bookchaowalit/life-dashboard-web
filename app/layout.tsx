import type { Metadata, Viewport } from 'next';
import { Noto_Sans_Thai } from 'next/font/google';

import AnalyticsProvider from '@/components/analytics/analytics-provider';
import { LoadingBar } from '@/components/link-pending';
import ShellNav from '@/components/shell-nav';
import { readConfig } from '@/lib/browser-analytics';

import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Solo Empire', template: '%s · Solo Empire' },
  description: 'หน้าเว็บเดียวของ Solo Empire: วันนี้ งานผลิต คลังความรู้ คลาวด์',
  appleWebApp: { capable: true, title: 'Solo Empire', statusBarStyle: 'black' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
};

const notoThai = Noto_Sans_Thai({ subsets: ['thai', 'latin'], display: 'swap', variable: '--font-thai' });

export const viewport: Viewport = { themeColor: '#1d211f' };

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" className={notoThai.variable}>
      <body>
        <a className="shell-skip-link" href="#main-content">ข้ามไปยังเนื้อหาหลัก</a>
        <LoadingBar />
        <ShellNav />
        <div id="main-content" tabIndex={-1}>{children}</div>
        {/* Consent banner and page views; absent (and posthog-js never loaded) unless analytics is configured. */}
        {readConfig() && <AnalyticsProvider />}
      </body>
    </html>
  );
}

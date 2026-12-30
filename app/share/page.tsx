import ClientSpace from '@/modules/analysis/share';

// Public on purpose: the page itself holds no data. What it shows comes from /api/share, which needs the client's
// own link (the part of the address after #, which browsers never send to a server).
export const metadata = { title: 'เอกสารโปรเจกต์', robots: { index: false, follow: false }, referrer: 'no-referrer' as const };

export default function Page() {
  return <ClientSpace />;
}

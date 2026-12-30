import type { Metadata } from 'next';

import { loadOverview } from '@/lib/expertise';
import { requirePageOwner } from '@/lib/page-auth';
import { Shell } from '@/modules/cells/ui';
import { loadPractice } from '@/modules/expertise/practice';
import { Expertise } from '@/modules/expertise/view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'ความเชี่ยวชาญและใบรับรอง' };

export default async function Page() {
  const session = await requirePageOwner();
  const [overview, practice] = await Promise.all([loadOverview(session, process.env), loadPractice(process.env)]);
  return (
    <Shell title="ความเชี่ยวชาญและใบรับรอง" subtitle="เรียนอะไรต่อ พิสูจน์ความสามารถได้ถึงไหน และสอบใบไหนได้บ้าง">
      <Expertise overview={overview} practice={practice} />
    </Shell>
  );
}

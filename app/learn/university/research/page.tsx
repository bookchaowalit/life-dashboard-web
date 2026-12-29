import type { Metadata } from 'next';

import { requirePageOwner } from '@/lib/page-auth';
import { loadCatalog } from '@/lib/university';
import { Shell } from '@/modules/cells/ui';
import { Research } from '@/modules/university/view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'งานวิจัย' };

export default async function Page() {
  const session = await requirePageOwner();
  return (
    <Shell title="งานวิจัย" subtitle="แผนวิจัยของตัวเอง และงานที่อ้างอิงในบทเรียน">
      <Research catalog={await loadCatalog(session, process.env)} />
    </Shell>
  );
}

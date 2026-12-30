import type { Metadata } from 'next';

import { bangkokDate } from '@/lib/cells/core';
import { requirePageOwner } from '@/lib/page-auth';
import { loadCatalog } from '@/lib/university';
import { Shell } from '@/modules/cells/ui';
import { loadProgress } from '@/modules/university/progress';
import { University } from '@/modules/university/view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'มหาวิทยาลัยส่วนตัว' };

export default async function Page() {
  const session = await requirePageOwner();
  const [catalog, progress] = await Promise.all([loadCatalog(session, process.env), loadProgress(process.env)]);
  return (
    <Shell title="มหาวิทยาลัยส่วนตัว" subtitle="ผังวิชา บทเรียน ห้องทดลอง และงานวิจัยของตัวเอง">
      <University catalog={catalog} progress={progress} today={bangkokDate(new Date())} />
    </Shell>
  );
}

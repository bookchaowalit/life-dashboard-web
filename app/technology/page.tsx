import type { Metadata } from 'next';

import { requirePageOwner } from '@/lib/page-auth';
import { loadTechnology } from '@/lib/technology';
import { Gate, Shell } from '@/modules/cells/ui';
import { Technology } from '@/modules/technology/view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'ผลงานตามเทคโนโลยี' };

export default async function Page() {
  const session = await requirePageOwner();
  const result = await loadTechnology(session, process.env);
  return (
    <Shell title="ผลงานตามเทคโนโลยี" subtitle="สาขาไหนมีผลงานพิสูจน์แล้ว สาขาไหนยังขาด และแต่ละงานพร้อมแค่ไหน">
      <Gate result={result}>{(view) => <Technology view={view} />}</Gate>
    </Shell>
  );
}

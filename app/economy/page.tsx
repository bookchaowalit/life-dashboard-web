import type { Metadata } from 'next';

import { loadEconomy, pick } from '@/lib/economy';
import { requirePageOwner } from '@/lib/page-auth';
import { Gate, Shell } from '@/modules/cells/ui';
import { EconomyPage } from '@/modules/economy/view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'เงินโลกไหลไปไหน' };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePageOwner();
  const [result, params] = await Promise.all([loadEconomy(session, process.env), searchParams]);
  return (
    <Shell title="เงินโลกไหลไปไหน" subtitle="เงินย้ายระหว่างประเทศ สินทรัพย์ และธุรกิจอย่างไร และเกี่ยวกับธุรกิจของเราตรงไหน">
      <Gate result={result}>{(economy) => <EconomyPage economy={economy} at={pick(params, economy)} />}</Gate>
    </Shell>
  );
}

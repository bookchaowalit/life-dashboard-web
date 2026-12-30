import { requirePageOwner } from '@/lib/page-auth';
import { loadLifeOverview } from '@/lib/cells/life-overview';
import { Shell } from '@/modules/cells/ui';
import View from '@/modules/life/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'ภาพรวมชีวิต' };

export default async function Page() {
  await requirePageOwner();
  const data = await loadLifeOverview(process.env);
  return (
    <Shell title="ภาพรวมชีวิต" subtitle="เป้าหมายที่คุณเลือกเอง ขั้นถัดไป และหลักฐานว่าขยับจริงไหม คุณเป็นคนตัดสินใจ">
      <View data={data} />
    </Shell>
  );
}

import { requirePageOwner } from '@/lib/page-auth';
import { loadLearning } from '@/lib/cells/life';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/learning/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'การเรียนรู้' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadLearning(process.env);
  return (
    <Shell title="การเรียนรู้" subtitle="โจทย์ฝึกวันนี้ ผล 30 วัน และประวัติ (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

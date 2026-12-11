import { requirePageOwner } from '@/lib/page-auth';
import { loadDiary } from '@/lib/cells/life';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/diary/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'บันทึก' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadDiary(process.env);
  return (
    <Shell title="บันทึก" subtitle="บันทึกประจำวัน บทเรียน และไอเดียล่าสุด (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

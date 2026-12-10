import { requirePageOwner } from '@/lib/page-auth';
import { loadRoles } from '@/lib/cells/work';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/roles/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'บทบาทและทักษะ' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadRoles(process.env);
  return (
    <Shell title="บทบาทและทักษะ" subtitle="บทบาทที่ทำอยู่ ทักษะที่กำลังเรียนและฝึก และบันทึกการเรียนรู้ล่าสุด (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

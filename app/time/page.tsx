import { requirePageOwner } from '@/lib/page-auth';
import { loadTime } from '@/lib/cells/life';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/time/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'เวลา' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadTime(process.env);
  return (
    <Shell title="เวลา" subtitle="เวลาที่ใช้วันนี้ สัปดาห์นี้ และแยกตามเรื่อง (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

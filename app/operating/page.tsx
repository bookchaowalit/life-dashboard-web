import { requirePageOwner } from '@/lib/page-auth';
import { loadOperating } from '@/lib/cells/work';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/operating/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'รอบทำงาน' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadOperating(process.env);
  return (
    <Shell title="รอบทำงาน" subtitle="รอบทำงานปัจจุบัน งานที่รับปาก KPI และการทบทวนล่าสุด (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

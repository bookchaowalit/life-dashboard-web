import { requirePageOwner } from '@/lib/page-auth';
import { loadHealth } from '@/lib/cells/life';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/health/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'สุขภาพ' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadHealth(process.env);
  return (
    <Shell title="สุขภาพ" subtitle="ค่าล่าสุดของตัวชี้วัดสุขภาพแต่ละตัว (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

import { requirePageOwner } from '@/lib/page-auth';
import { loadCrm } from '@/lib/cells/crm';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/crm/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'ลูกค้า (CRM)' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadCrm(process.env);
  return (
    <Shell title="ลูกค้า (CRM)" subtitle="ดีลแต่ละขั้น งานติดตาม และลูกค้า (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

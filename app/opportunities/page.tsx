import { requirePageOwner } from '@/lib/page-auth';
import { loadOpportunities } from '@/lib/cells/life';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/opportunities/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'โอกาสธุรกิจ' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadOpportunities(process.env);
  return (
    <Shell title="โอกาสธุรกิจ" subtitle="โอกาสที่กำลังหาข้อมูล ทดสอบ และลงมือ (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

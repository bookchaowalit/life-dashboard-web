import { requirePageOwner } from '@/lib/page-auth';
import { loadOffers } from '@/lib/cells/life';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/offers/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'ข้อเสนอขาย' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadOffers(process.env);
  return (
    <Shell title="ข้อเสนอขาย" subtitle="สินค้าและบริการ ราคา และช่องทางที่วางขาย (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

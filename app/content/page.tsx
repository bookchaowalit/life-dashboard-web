import { requirePageOwner } from '@/lib/page-auth';
import { loadContent } from '@/lib/cells/life';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/content/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'คอนเทนต์' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadContent(process.env);
  return (
    <Shell title="คอนเทนต์" subtitle="แผนคอนเทนต์ แคมเปญ และชิ้นที่เผยแพร่ล่าสุด (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

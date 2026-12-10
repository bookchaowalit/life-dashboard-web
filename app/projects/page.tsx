import { requirePageOwner } from '@/lib/page-auth';
import { loadProjects } from '@/lib/cells/work';
import { Gate, Shell } from '@/modules/cells/ui';
import View from '@/modules/projects/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'โปรเจกต์' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadProjects(process.env);
  return (
    <Shell title="โปรเจกต์" subtitle="โปรเจกต์ที่เปิดอยู่ ความคืบหน้า และงานย่อยที่ติดขัด (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} />}</Gate>
    </Shell>
  );
}

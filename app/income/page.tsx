import { requirePageOwner } from '@/lib/page-auth';
import { type CatalogStatus, loadIncome } from '@/lib/income';
import { Gate, Shell } from '@/modules/cells/ui';
import View, { FILTERS } from '@/modules/income/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'ช่องทางหารายได้' };

type Props = { searchParams: Promise<{ status?: string | string[] }> };

export default async function Page({ searchParams }: Props) {
  const session = await requirePageOwner();
  const raw = (await searchParams).status;
  const filter = (FILTERS as string[]).includes(String(raw)) ? (raw as CatalogStatus) : 'all';
  const result = await loadIncome(session, process.env);
  return (
    <Shell title="ช่องทางหารายได้" subtitle="ทุกสายที่ทำอยู่ เงินที่เข้าจริง และประเภทการหารายได้ทั้ง 140 แบบ (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => <View data={data} filter={filter} />}</Gate>
    </Shell>
  );
}

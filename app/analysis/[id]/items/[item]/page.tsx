import { notFound } from 'next/navigation';

import { kindOf, recordId } from '@/lib/analysis/kinds';
import { loadAnalysisItem } from '@/lib/cells/analysis';
import { requirePageOwner } from '@/lib/page-auth';
import { Frame } from '@/modules/analysis/frame';
import { ItemView } from '@/modules/analysis/item';
import { Gate } from '@/modules/cells/ui';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'รายละเอียดรายการ (BA/SA)' };

export default async function Page({ params }: { params: Promise<{ id: string; item: string }> }) {
  await requirePageOwner();
  const { id: rawId, item: rawItem } = await params;
  const [id, item] = [recordId(rawId), recordId(rawItem)];
  if (!id || !item) notFound();
  const result = await loadAnalysisItem(process.env, id, item);
  if (result.ok && !result.data) notFound();
  const found = result.ok ? result.data : null;
  return (
    <Frame title={found ? `${found.item.key} ${found.item.title}` : 'รายการ'} project={found?.project} tab={found ? kindOf(found.item.kind)?.workspace : undefined}>
      <Gate result={result}>{(data) => (data ? <ItemView data={data} /> : null)}</Gate>
    </Frame>
  );
}

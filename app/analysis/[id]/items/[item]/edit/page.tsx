import { notFound } from 'next/navigation';

import { kindLabel, kindOf, recordId } from '@/lib/analysis/kinds';
import { loadAnalysisItem } from '@/lib/cells/analysis';
import { requirePageOwner } from '@/lib/page-auth';
import Editor from '@/modules/analysis/editor';
import { Frame } from '@/modules/analysis/frame';
import { Gate } from '@/modules/cells/ui';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'แก้รายการ (BA/SA)' };

export default async function Page({ params }: { params: Promise<{ id: string; item: string }> }) {
  await requirePageOwner();
  const { id: rawId, item: rawItem } = await params;
  const [id, item] = [recordId(rawId), recordId(rawItem)];
  if (!id || !item) notFound();
  const result = await loadAnalysisItem(process.env, id, item);
  if (result.ok && !result.data) notFound();
  const found = result.ok ? result.data?.item : undefined;
  return (
    <Frame title={found ? `แก้ ${found.key}` : 'แก้รายการ'} subtitle={found && kindLabel(found.kind)} project={result.ok ? result.data?.project : undefined} tab={found && kindOf(found.kind)?.workspace}>
      <Gate result={result}>{(data) => (data ? <Editor key={data.item.version} projectId={id} kind={data.item.kind} item={data.item} /> : null)}</Gate>
    </Frame>
  );
}

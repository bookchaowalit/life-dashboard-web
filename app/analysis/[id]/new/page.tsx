import { notFound } from 'next/navigation';

import { kindOf, recordId } from '@/lib/analysis/kinds';
import { loadAnalysisWorkspace } from '@/lib/cells/analysis';
import { requirePageOwner } from '@/lib/page-auth';
import Editor from '@/modules/analysis/editor';
import { Frame } from '@/modules/analysis/frame';
import { Gate } from '@/modules/cells/ui';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'เพิ่มรายการ (BA/SA)' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string | string[] }> }) {
  await requirePageOwner();
  const id = recordId((await params).id);
  const kind = kindOf(String((await searchParams).kind ?? ''));
  if (!id || !kind) notFound();
  const result = await loadAnalysisWorkspace(process.env, id);
  if (result.ok && !result.data) notFound();
  return (
    <Frame title={`เพิ่ม ${kind.label}`} subtitle={kind.hint} project={result.ok ? result.data?.trace.project : undefined} tab={kind.workspace}>
      <Gate result={result}>{() => <Editor projectId={id} kind={kind.id} />}</Gate>
    </Frame>
  );
}

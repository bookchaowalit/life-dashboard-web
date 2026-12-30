import { notFound } from 'next/navigation';

import { recordId } from '@/lib/analysis/kinds';
import { loadAnalysisWorkspace } from '@/lib/cells/analysis';
import { requirePageOwner } from '@/lib/page-auth';
import { Frame } from '@/modules/analysis/frame';
import { Overview } from '@/modules/analysis/views';
import { Gate } from '@/modules/cells/ui';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'ภาพรวมโปรเจกต์ (BA/SA)' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePageOwner();
  const id = recordId((await params).id);
  if (!id) notFound();
  const result = await loadAnalysisWorkspace(process.env, id);
  if (result.ok && !result.data) notFound();
  const project = result.ok ? result.data?.trace.project : undefined;
  return (
    <Frame title={project?.name ?? 'โปรเจกต์'} project={project} tab="">
      <Gate result={result}>{(data) => (data ? <Overview data={data} /> : null)}</Gate>
    </Frame>
  );
}

import { notFound } from 'next/navigation';

import { DOCUMENTS, recordId } from '@/lib/analysis/kinds';
import { loadAnalysisDocument, loadAnalysisWorkspace } from '@/lib/cells/analysis';
import { requirePageOwner } from '@/lib/page-auth';
import { DocumentView } from '@/modules/analysis/document';
import { day, Frame } from '@/modules/analysis/frame';
import { Gate } from '@/modules/cells/ui';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'เอกสารโปรเจกต์ (BA/SA)' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string; name: string }>; searchParams: Promise<{ approved?: string | string[] }> }) {
  await requirePageOwner();
  const { id: rawId, name } = await params;
  const id = recordId(rawId);
  const known = DOCUMENTS.find((d) => d.id === name);
  if (!id || !known) notFound();
  const approved = (await searchParams).approved === '1';
  const [result, workspace] = await Promise.all([loadAnalysisDocument(process.env, id, known.id, approved), loadAnalysisWorkspace(process.env, id)]);
  if (!result.ok && result.code === 'not_found') notFound();
  return (
    <Frame title={known.label} subtitle={known.about} project={workspace.ok ? workspace.data?.trace.project : undefined} tab="documents">
      <Gate result={result}>{(data) => <DocumentView data={data} projectId={id} printed={day(new Date().toISOString())} />}</Gate>
    </Frame>
  );
}

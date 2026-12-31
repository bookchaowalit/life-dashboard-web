import { notFound } from 'next/navigation';

import { recordId } from '@/lib/analysis/kinds';
import { loadAnalysisHandover, loadAnalysisRuns, loadAnalysisWorkspace } from '@/lib/cells/analysis';
import { requirePageOwner } from '@/lib/page-auth';
import { Frame, TABS } from '@/modules/analysis/frame';
import { AiView, DocumentList, Handover, TraceView, WorkspaceView } from '@/modules/analysis/views';
import { Gate } from '@/modules/cells/ui';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'งานวิเคราะห์ (BA/SA)' };

type Query = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value.slice(0, 200) : '');

export default async function Page({ params, searchParams }: { params: Promise<{ id: string; tab: string }>; searchParams: Promise<Query> }) {
  await requirePageOwner();
  const { id: raw, tab } = await params;
  const id = recordId(raw);
  const known = TABS.find((t) => t.id && t.id === tab);
  if (!id || !known) notFound();
  const query = await searchParams;
  const result = await loadAnalysisWorkspace(process.env, id);
  if (result.ok && !result.data) notFound();
  const project = result.ok ? result.data?.trace.project : undefined;
  const runs = tab === 'ai' && project ? await loadAnalysisRuns(process.env, id) : null;
  const handover = tab === 'handover' && project ? await loadAnalysisHandover(process.env, id) : null;
  return (
    <Frame title={known.label} project={project} tab={tab}>
      <Gate result={result}>
        {(data) => {
          if (!data) return null;
          if (tab === 'ba' || tab === 'sa') return <WorkspaceView data={data} workspace={tab} filter={{ q: one(query.q), kind: one(query.kind), status: one(query.status) }} />;
          if (tab === 'trace') return <TraceView data={data} />;
          if (tab === 'documents') return <DocumentList projectId={id} />;
          if (runs) return <Gate result={runs}>{(found) => <AiView data={data} {...found} />}</Gate>;
          return handover && <Gate result={handover}>{(found) => <Handover projectId={id} {...found} now={Date.now()} />}</Gate>;
        }}
      </Gate>
    </Frame>
  );
}

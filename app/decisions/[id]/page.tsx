import { notFound } from 'next/navigation';

import { requirePageOwner } from '@/lib/page-auth';
import { loadDecision, loadDecisions } from '@/lib/cells/loaders';
import { isQuestion, readComparison } from '@/lib/owner-questions';
import { Gate, Shell } from '@/modules/cells/ui';
import { QuestionView, waitingInOrder } from '@/modules/decisions/question';
import { DecisionDetailView } from '@/modules/decisions/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'รายละเอียดการตัดสินใจ' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePageOwner();
  const { id } = await params;
  if (!/^[1-9][0-9]{0,15}$/.test(id)) notFound();
  const [result, all] = await Promise.all([loadDecision(process.env, Number(id)), loadDecisions(process.env)]);
  if (result.ok && result.data === null) notFound();
  const record = result.ok ? result.data?.decision : undefined;
  const comparison = record && isQuestion(record) && record.privacy_class !== 'sensitive' ? readComparison(record) : null;
  if (result.ok && result.data && comparison) {
    const waiting = waitingInOrder(all.ok ? all.data : []).filter((d) => d.id !== Number(id));
    return (
      <Shell title={comparison.question} subtitle={waiting.length ? `ยังมีอีก ${waiting.length} เรื่องรออยู่` : 'เรื่องสุดท้ายที่รออยู่'}>
        <QuestionView data={result.data} next={waiting.length ? `/decisions/${waiting[0].id}` : '/decisions'} />
      </Shell>
    );
  }
  return (
    <Shell title={`การตัดสินใจ #${id}`} subtitle="รายละเอียดและประวัติ (อ่านอย่างเดียว)">
      <Gate result={result}>{(data) => (data ? <DecisionDetailView data={data} /> : null)}</Gate>
    </Shell>
  );
}

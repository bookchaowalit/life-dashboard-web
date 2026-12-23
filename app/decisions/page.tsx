import { requirePageOwner } from '@/lib/page-auth';
import { loadDecisions } from '@/lib/cells/loaders';
import { isQuestion } from '@/lib/owner-questions';
import { Gate, Shell } from '@/modules/cells/ui';
import { QuestionQueue } from '@/modules/decisions/question';
import { DecisionList } from '@/modules/decisions/view';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'การตัดสินใจ' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadDecisions(process.env);
  return (
    <Shell title="การตัดสินใจ" subtitle="เรื่องที่ AI รอให้คุณเลือก และการตัดสินใจอื่นที่ยังเปิดอยู่">
      <Gate result={result}>{(items) => (
        <>
          <QuestionQueue items={items.filter(isQuestion)} />
          {items.some((d) => !isQuestion(d)) && (
            <section className="cells-section" aria-label="การตัดสินใจอื่น">
              <h2>การตัดสินใจอื่น</h2>
              {items.some((d) => !isQuestion(d)) && (
            <section className="cells-section" aria-label="การตัดสินใจอื่น">
              <h2>การตัดสินใจอื่น</h2>
              <DecisionList items={items.filter((d) => !isQuestion(d))} />
            </section>
          )}
            </section>
          )}
        </>
      )}</Gate>
    </Shell>
  );
}

import { randomUUID } from 'node:crypto';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { sheetOf } from '@/lib/expertise';
import { requirePageOwner } from '@/lib/page-auth';
import { courseHref, coursesOf, isCourse, loadCatalog, loadUniversityQuiz } from '@/lib/university';
import { Gate, Shell } from '@/modules/cells/ui';
import { Quiz } from '@/modules/expertise/quiz';
import '@/modules/expertise/expertise.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'แบบทดสอบ' };

export default async function Page({ params }: { params: Promise<{ course: string }> }) {
  const session = await requirePageOwner();
  const { course: id } = await params;
  if (!isCourse(id)) notFound();
  const catalog = await loadCatalog(session, process.env);
  const course = catalog.ok ? coursesOf(catalog.data).get(id) : undefined;
  if (catalog.ok && !course?.questions) notFound();
  const quiz = catalog.ok ? await loadUniversityQuiz(session, process.env, id, course?.title ?? id) : catalog;
  return (
    <Shell title={`แบบทดสอบ: ${course?.title ?? id}`} subtitle="ทำเองโดยไม่เปิดบทเรียนและไม่ใช้ AI ช่วย ผ่านเมื่อถูก 80% ขึ้นไป">
      {/* A new key for every sheet: a restart clears the old answers and result. */}
      <Gate result={quiz}>{(data) => (
        <div className="m-exp">
          <Quiz key={randomUUID()} sheet={sheetOf(data)} lessonHref={courseHref(id)} endpoint="/api/owner/learning/university/quiz"
            passedNote="ผลนี้เป็นการฝึก ใช้เป็นข้อหนึ่งของการจบวิชาได้ แต่ไม่ใช่หลักฐานความสามารถ เฉลยอยู่ใต้แต่ละข้อ" />
        </div>
      )}</Gate>
    </Shell>
  );
}

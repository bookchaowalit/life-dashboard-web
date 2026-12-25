import { randomUUID } from 'node:crypto';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { isSlug, lessonHref, loadQuiz, sheetOf } from '@/lib/expertise';
import { requirePageOwner } from '@/lib/page-auth';
import { Gate, Shell } from '@/modules/cells/ui';
import { Quiz } from '@/modules/expertise/quiz';
import '@/modules/expertise/expertise.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'แบบทดสอบ' };

export default async function Page({ params }: { params: Promise<{ lesson: string }> }) {
  const session = await requirePageOwner();
  const { lesson: slug } = await params;
  if (!isSlug(slug)) notFound();
  const quiz = await loadQuiz(session, process.env, slug);
  if (!quiz.ok && quiz.code === 'not_found') notFound();
  return (
    <Shell title={quiz.ok ? `แบบทดสอบ: ${quiz.data.title}` : 'แบบทดสอบ'} subtitle="ทำเองโดยไม่เปิดบทเรียนและไม่ใช้ AI ช่วย ผ่านเมื่อถูก 80% ขึ้นไป ผลบนหน้านี้เป็นการฝึก">
      {/* A new key for every sheet: a restart clears the old answers and result. */}
      <Gate result={quiz}>{(data) => <div className="m-exp"><Quiz key={randomUUID()} sheet={sheetOf(data)} lessonHref={lessonHref(slug)} /></div>}</Gate>
    </Shell>
  );
}

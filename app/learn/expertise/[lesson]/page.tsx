import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { isSlug, loadLesson } from '@/lib/expertise';
import { requirePageOwner } from '@/lib/page-auth';
import { Gate, Shell } from '@/modules/cells/ui';
import { loadPractice } from '@/modules/expertise/practice';
import { LessonView } from '@/modules/expertise/view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'บทเรียน' };

export default async function Page({ params }: { params: Promise<{ lesson: string }> }) {
  const session = await requirePageOwner();
  const { lesson: slug } = await params;
  if (!isSlug(slug)) notFound();
  const [lesson, practice] = await Promise.all([loadLesson(session, process.env, slug), loadPractice(process.env)]);
  if (!lesson.ok && lesson.code === 'not_found') notFound();
  return (
    <Shell title={lesson.ok ? lesson.data.title : 'บทเรียน'} subtitle={lesson.ok ? lesson.data.description : ''}>
      <p><Link href="/learn/expertise#lessons">กลับไปบทเรียนทั้งหมด</Link></p>
      <Gate result={lesson}>{(data) => <LessonView lesson={data} saved={practice.get(slug)} />}</Gate>
    </Shell>
  );
}

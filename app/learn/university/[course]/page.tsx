import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { requirePageOwner } from '@/lib/page-auth';
import { coursesOf, isCourse, loadCatalog, loadUniversityLesson } from '@/lib/university';
import { Gate, Shell } from '@/modules/cells/ui';
import { loadProgress } from '@/modules/university/progress';
import { CourseView } from '@/modules/university/view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'รายวิชา' };

export default async function Page({ params }: { params: Promise<{ course: string }> }) {
  const session = await requirePageOwner();
  const { course: id } = await params;
  if (!isCourse(id)) notFound();
  const [catalog, progress] = await Promise.all([loadCatalog(session, process.env), loadProgress(process.env)]);
  const course = catalog.ok ? coursesOf(catalog.data).get(id) : undefined;
  if (catalog.ok && !course) notFound();
  const lesson = course?.lesson === 'university' ? await loadUniversityLesson(session, process.env, id) : null;
  return (
    <Shell title={course?.title ?? 'รายวิชา'} subtitle={course?.subject.name ?? 'มหาวิทยาลัยส่วนตัว'}>
      <Gate result={catalog}>{(c) => <CourseView catalog={c} id={id} lesson={lesson} progress={progress} />}</Gate>
    </Shell>
  );
}

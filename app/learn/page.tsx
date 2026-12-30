import type { Metadata } from 'next';

import { requirePageOwner } from '@/lib/page-auth';
import CourseHome from '@/modules/learn/home';
import { loadCourseProgress } from '@/modules/learn/load';
import '@/modules/learn/module.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'เรียน Security' };

export default async function Page() {
  await requirePageOwner();
  const saved = await loadCourseProgress(process.env);
  return (
    <main className="m-learn">
      <CourseHome saved={saved} />
    </main>
  );
}

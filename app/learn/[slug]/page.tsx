import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { requirePageOwner } from '@/lib/page-auth';
import { CONTENT, neighbors } from '@/modules/learn/catalog';
import ChapterRuntime from '@/modules/learn/chapter-runtime';
import { loadChapterAnswers } from '@/modules/learn/load';
import { HTML, openChapter } from '@/modules/learn/pages';
import '@/modules/learn/module.css';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const chapter = openChapter((await params).slug);
  return chapter ? { title: `บท ${chapter.no} ${chapter.en}` } : { title: 'ไม่พบบทเรียน' };
}

export default async function Page({ params }: Params) {
  await requirePageOwner();
  const { slug } = await params;
  if (!openChapter(slug)) notFound();
  const content = CONTENT[slug];
  const html = HTML[slug];
  const saved = await loadChapterAnswers(process.env, slug);
  const { prev, next } = neighbors(slug);
  return (
    <div className="m-learn">
      <ChapterRuntime html={html} slug={slug} flows={content.flows} quiz={content.quiz} saved={saved.answers} savedAt={saved.savedAt} />
      <nav className="pager wrap" aria-label="บทก่อนหน้าและบทถัดไป">
        <PagerLink dir="prev" chapter={prev} />
        <Link className="pager-home" href="/learn">ทุกบท</Link>
        <PagerLink dir="next" chapter={next} />
      </nav>
    </div>
  );
}

function PagerLink({ dir, chapter }: { dir: 'prev' | 'next'; chapter: ReturnType<typeof neighbors>['prev'] }) {
  if (!chapter) return <span className={`pager-link ${dir} empty`} />;
  const inner = (
    <>
      <span className="pager-dir">{dir === 'prev' ? '← บทก่อนหน้า' : 'บทถัดไป →'}</span>
      <span className="pager-title">บท {chapter.no} · {chapter.title}</span>
      {chapter.status !== 'open' && <span className="pager-soon">ยังไม่เปิด</span>}
    </>
  );
  return chapter.status === 'open'
    ? <Link className={`pager-link ${dir}`} href={`/learn/${chapter.slug}`}>{inner}</Link>
    : <span className={`pager-link ${dir} off`}>{inner}</span>;
}

'use client';

import { useEffect, useRef, useState } from 'react';

import { LABS } from './labs';
import { type Answers, pushAnswers, quizKey, readAnswers, remember, seedAnswers, storageWorks, touch } from './progress';
import { initChapter } from './runtime.js';

type Props = { html: string; slug: string; flows: Record<string, unknown>; quiz: unknown[]; saved: Answers; savedAt: string | null };
type Sync = 'idle' | 'saving' | 'saved' | 'failed';

const SYNC_TEXT: Record<Sync, string> = {
  idle: '', saving: 'กำลังบันทึกผล quiz เข้า learning…', saved: 'บันทึกผล quiz เข้า learning แล้ว', failed: 'ยังบันทึกเข้า learning ไม่ได้ เก็บไว้ในเบราว์เซอร์นี้ก่อน จะลองอีกครั้งเมื่อตอบข้อถัดไป',
};

/** Renders a chapter's markup, starts its diagrams, labs and quiz, and mirrors quiz answers to the learning cell. */
export default function ChapterRuntime({ html, slug, flows, quiz, saved, savedAt }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [sync, setSync] = useState<Sync>('idle');

  useEffect(() => {
    const node = ref.current;
    if (!node || node.dataset.ready) return;
    node.dataset.ready = '1';
    remember(slug);
    seedAnswers(slug, saved, savedAt);
    const canSync = storageWorks();
    const stopChapter = initChapter(flows, quiz, quizKey(slug));
    const stopLabs = LABS[slug]?.();

    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending = false;
    let inFlight = false;
    let again = false;
    const schedule = (ms: number) => {
      if (!canSync) { setSync('failed'); return; }
      touch(slug);
      pending = true;
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), ms);
    };
    const flushNow = () => {
      if (!pending) return;
      pending = false;
      clearTimeout(timer);
      void pushAnswers(slug, readAnswers(slug), true);
    };
    const flush = async () => {
      pending = false;
      if (inFlight) { again = true; return; }
      inFlight = true;
      setSync('saving');
      const ok = await pushAnswers(slug, readAnswers(slug));
      inFlight = false;
      setSync(ok ? 'saved' : 'failed');
      if (again) { again = false; void flush(); }
    };
    const onChange = (event: Event) => {
      const target = event.target as HTMLInputElement | null;
      if (!target?.name || !/^q\d+$/.test(target.name)) return;
      schedule(1200);
    };
    const onReset = (event: Event) => {
      if ((event.target as HTMLElement | null)?.id !== 'qReset') return;
      schedule(300);
    };
    node.addEventListener('change', onChange);
    node.addEventListener('click', onReset);
    window.addEventListener('pagehide', flushNow);
    return () => {
      // Leaving the chapter before the debounce fires still sends the last answers.
      flushNow();
      window.removeEventListener('pagehide', flushNow);
      node.removeEventListener('change', onChange);
      node.removeEventListener('click', onReset);
      stopChapter();
      stopLabs?.();
      delete node.dataset.ready;
    };
  }, [slug, flows, quiz, saved, savedAt]);

  return (
    <>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: course markup is our own static content, built into the bundle */}
      <div ref={ref} dangerouslySetInnerHTML={{ __html: html }} /* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml.react-dangerouslysetinnerhtml */ />
      <p className={`learn-sync s-${sync}`} role="status">{SYNC_TEXT[sync]}</p>
    </>
  );
}

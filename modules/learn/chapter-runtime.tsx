'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { LABS } from './labs';
import { type Answers, pushAnswers, quizKey, readAnswers, remember, score, seedAnswers, storageWorks, touch } from './progress';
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
  const [slot, setSlot] = useState<Element | null>(null);
  const [answers, setAnswers] = useState<Answers>({});

  useEffect(() => {
    const node = ref.current;
    if (!node || node.dataset.ready) return;
    node.dataset.ready = '1';
    remember(slug);
    seedAnswers(slug, saved, savedAt);
    const canSync = storageWorks();
    const stopChapter = initChapter(flows, quiz, quizKey(slug));
    // Quiz score summary goes into the chapter header, next to the title.
    // The markup reserves the slot (no layout shift); older markup gets one appended.
    let mount: Element | null = node.querySelector('header.top .ch-score-slot');
    let added = false;
    const header = node.querySelector('header.top .wrap');
    if (!mount && header) {
      mount = document.createElement('div');
      mount.className = 'ch-score-slot';
      header.appendChild(mount);
      added = true;
    }
    setSlot(mount);
    // Read the answers shown on screen, so the summary is right even when browser storage is blocked.
    const refresh = () => {
      const shown: Answers = {};
      for (const input of node.querySelectorAll<HTMLInputElement>('#quizBox input[type=radio]:checked')) {
        const m = /^q(\d+)$/.exec(input.name);
        if (m) shown[m[1]] = Number(input.value);
      }
      setAnswers(Object.keys(shown).length ? shown : readAnswers(slug));
    };
    refresh();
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
      setSync('idle');
      setTimeout(refresh, 0);
      schedule(1200);
    };
    const onReset = (event: Event) => {
      if ((event.target as HTMLElement | null)?.id !== 'qReset') return;
      setSync('idle');
      setTimeout(() => setAnswers({}), 0);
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
      if (added) mount?.remove();
      setSlot(null);
      delete node.dataset.ready;
    };
  }, [slug, flows, quiz, saved, savedAt]);

  return (
    <>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: course markup is our own static content, built into the bundle */}
      <div ref={ref} dangerouslySetInnerHTML={{ __html: html }} /* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml.react-dangerouslysetinnerhtml */ />
      <p className={`learn-sync s-${sync}`} role="status">{SYNC_TEXT[sync]}</p>
      {slot && createPortal(<ChapterScore answers={answers} quiz={quiz} sync={sync} />, slot)}
    </>
  );
}

type QuizItem = [string, string[], number, string];

/** The chapter's quiz score at a glance: answered, right, score and whether it reached the learning cell. */
function ChapterScore({ answers, quiz, sync }: { answers: Answers; quiz: unknown[]; sync: Sync }) {
  const key = (quiz as QuizItem[]).map((item) => item[2]);
  const p = score(answers, key);
  const percent = p.total ? Math.round((p.right / p.total) * 100) : 0;
  const state = p.done === 0 ? 'ยังไม่ได้ทำ quiz' : p.done >= p.total ? `ทำครบแล้ว คะแนน ${percent}%` : `ตอบแล้ว ${p.done}/${p.total} ข้อ ถูก ${p.right}`;
  const saved = sync === 'saved' ? ' · บันทึกเข้า learning แล้ว' : sync === 'failed' ? ' · ยังไม่ได้บันทึกเข้า learning' : '';
  return (
    <a className="ch-score" href="#quiz">
      <span className="ch-score-k">Quiz บทนี้</span>
      <span className="ch-score-v">{state}<small>{saved}</small></span>
      <span className="ch-score-bar" aria-hidden="true"><b style={{ width: `${p.total ? (p.done / p.total) * 100 : 0}%` }} /></span>
      <span className="ch-score-go">{p.done >= p.total && p.total ? 'ดูเฉลย →' : 'ไปทำ quiz →'}</span>
    </a>
  );
}

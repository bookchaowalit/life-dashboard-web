'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import type { Cert, CertId, Chapter } from './catalog';
import { lastVisited, localAt, type Progress as P, readAnswers, score } from './progress';

export type CardData = Chapter & { diagrams: number; labs: number; answers: number[] };
export type TrackData = { id: string; title: string; en: string; blurb: string; chapters: CardData[] };
type Progress = Record<string, P>;

const OVERVIEW = '00-auth-architecture';
const STATUS = { open: 'อ่านได้', next: 'บทถัดไป', planned: 'ในแผน' } as const;
const pct = (p?: P) => (p && p.total ? Math.round((p.right / p.total) * 100) : 0);

/** Course index: progress from quiz scores, search, cert filter, tracks (learning cell first, this browser as fallback). */
export default function Explorer({ tracks, certs, saved }: { tracks: TrackData[]; certs: Cert[]; saved: Record<string, P> }) {
  const [q, setQ] = useState('');
  const [cert, setCert] = useState<CertId | 'all'>('all');
  const [openOnly, setOpenOnly] = useState(false);
  const [progress, setProgress] = useState<Progress>(() => ({ ...saved }));
  const [last, setLast] = useState<string | null>(null);

  useEffect(() => {
    const p: Progress = {};
    for (const t of tracks) {
      for (const c of t.chapters) {
        if (!c.answers.length) continue;
        const local = score(readAnswers(c.slug), c.answers);
        const server = saved[c.slug];
        const at = localAt(c.slug);
        // The newer copy wins: the cell's saved_at against this browser's last change.
        const serverNewer = server && (local.done === 0 || (server.savedAt != null && (!at || server.savedAt > at)));
        p[c.slug] = serverNewer ? server : local;
      }
    }
    setProgress(p);
    setLast(lastVisited());
  }, [tracks, saved]);

  const certName = useMemo(() => Object.fromEntries(certs.map((c) => [c.id, c.short])), [certs]);
  const all = tracks.flatMap((t) => t.chapters);
  const open = all.filter((c) => c.status === 'open');
  const resume = all.find((c) => c.slug === last && c.status === 'open') ?? open.find((c) => (progress[c.slug]?.done ?? 0) < c.answers.length) ?? open[0];

  const match = (c: CardData) => {
    if (openOnly && c.status !== 'open') return false;
    if (cert !== 'all' && !c.certs.includes(cert)) return false;
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return [c.title, c.en, c.summary, c.no, ...c.topics, ...c.certs.map((id) => certName[id])].join(' ').toLowerCase().includes(needle);
  };
  const shown = tracks.map((t) => ({ ...t, chapters: t.chapters.filter(match) })).filter((t) => t.chapters.length);
  const count = shown.reduce((n, t) => n + t.chapters.length, 0);
  const filtered = q.trim() !== '' || cert !== 'all' || openOnly;

  return (
    <>
      <ScoreBoard open={open} progress={progress} resume={resume} resumed={resume?.slug === last} />

      <section className="wrap sec" id="learn" aria-labelledby="learn-title">
        <div className="sec-head">
          <h2 id="learn-title">บทเรียน</h2>
          <p className="muted" aria-live="polite">{filtered ? `ตรงกับตัวกรอง ${count} บท` : `${open.length} บทอ่านได้ จาก ${all.length} บท`}</p>
        </div>
        <div className="filters">
          <label className="search" htmlFor="q">
            <span className="sr-only">ค้นหาบทเรียน</span>
            <input id="q" type="search" placeholder="ค้นหา เช่น Kerberos, mTLS, RBAC" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="filter-row">
            <fieldset className="chips">
              <legend className="sr-only">กรองตาม cert</legend>
              <button type="button" className={cert === 'all' ? 'chip on' : 'chip'} aria-pressed={cert === 'all'} onClick={() => setCert('all')}>ทุก cert</button>
              {certs.map((c) => (
                <button key={c.id} type="button" className={cert === c.id ? 'chip on' : 'chip'} aria-pressed={cert === c.id} onClick={() => setCert(c.id)}>
                  {c.short}
                </button>
              ))}
            </fieldset>
            <label className="switch" htmlFor="openOnly">
              <input id="openOnly" type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
              <span>เฉพาะบทที่อ่านได้</span>
            </label>
          </div>
        </div>

        {shown.length === 0 && (
          <div className="empty">
            <p>ไม่มีบทที่ตรงกับตัวกรองนี้</p>
            <button type="button" className="btn" onClick={() => { setQ(''); setCert('all'); setOpenOnly(false); }}>ล้างตัวกรอง</button>
          </div>
        )}

        {shown.map((t) => {
          const full = tracks.find((x) => x.id === t.id) ?? t;
          const openHere = full.chapters.filter((c) => c.status === 'open').length;
          const openCards = t.chapters.filter((c) => c.status === 'open');
          const planned = t.chapters.filter((c) => c.status !== 'open');
          return (
            <div key={t.id} className="track">
              <div className="track-head">
                <div>
                  <p className="eyebrow">Track · {t.en}</p>
                  <h3>{t.title}</h3>
                  <p className="muted">{t.blurb}</p>
                </div>
                <div className="track-meter">
                  <span>อ่านได้ {openHere} จาก {full.chapters.length} บท</span>
                  <i aria-hidden="true"><b style={{ width: `${(openHere / full.chapters.length) * 100}%` }} /></i>
                </div>
              </div>
              {openCards.length > 0 && (
                <ul className="cards">
                  {openCards.map((c) => <li key={c.slug}><OpenCard c={c} p={progress[c.slug]} certName={certName} /></li>)}
                </ul>
              )}
              {planned.length > 0 && (
                <ul className="plan-list">
                  {planned.map((c) => <li key={c.slug}><PlanRow c={c} certName={certName} /></li>)}
                </ul>
              )}
            </div>
          );
        })}
      </section>

      <section className="wrap sec" id="certs" aria-labelledby="certs-title">
        <div className="sec-head"><h2 id="certs-title">เตรียมสอบ cert ไหน</h2><p className="muted">กดเพื่อดูเฉพาะบทที่ออกสอบ cert นั้น</p></div>
        <ul className="certs">
          {certs.map((c) => {
            const n = all.filter((ch) => ch.certs.includes(c.id));
            const o = n.filter((ch) => ch.status === 'open').length;
            return (
              <li key={c.id}>
                <button type="button" className={cert === c.id ? 'cert on' : 'cert'} aria-pressed={cert === c.id}
                  onClick={() => { setCert(c.id); document.getElementById('learn')?.scrollIntoView(); }}>
                  <span className="cert-s">{c.short}</span>
                  <span className="cert-n">{c.name}</span>
                  <span className="cert-m">อ่านได้ {o} บท · ในแผน {n.length} บท</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

/** Your progress, from quiz scores: average score, answered questions and the chapter to continue. */
function ScoreBoard({ open, progress, resume, resumed }: { open: CardData[]; progress: Progress; resume?: CardData; resumed: boolean }) {
  const total = open.reduce((n, c) => n + c.answers.length, 0);
  const done = open.reduce((n, c) => n + (progress[c.slug]?.done ?? 0), 0);
  const right = open.reduce((n, c) => n + (progress[c.slug]?.right ?? 0), 0);
  const finished = open.filter((c) => c.answers.length && (progress[c.slug]?.done ?? 0) >= c.answers.length).length;
  const accuracy = done ? Math.round((right / done) * 100) : 0;
  const coverage = total ? Math.round((done / total) * 100) : 0;
  return (
    <section className="wrap sec score-sec" aria-labelledby="score-title">
      <div className="scoreboard">
        <div className="sb-main">
          <h2 id="score-title">ความคืบหน้าของคุณ</h2>
          {done === 0 ? (
            <p className="muted">ยังไม่มีคะแนน เริ่มจากบท 00 แล้วทำ quiz ท้ายบท คะแนนจะขึ้นที่นี่และในหน้าการเรียนรู้</p>
          ) : (
            <p className="muted">ตอบ quiz แล้ว {done} จาก {total} ข้อ ถูก {right} ข้อ</p>
          )}
          <div className="sb-figs">
            <Ring value={accuracy} label="ตอบถูก" sub={done ? `${right}/${done} ข้อที่ตอบ` : 'ยังไม่ได้ตอบ'} />
            <Ring value={coverage} label="ทำ quiz ไปแล้ว" sub={`${done}/${total} ข้อ`} />
            <div className="sb-stat"><strong>{finished}<small>/{open.length}</small></strong><span>บทที่ทำ quiz ครบ</span></div>
          </div>
        </div>
        <div className="sb-side">
          {resume && (
            <Link className="resume" href={`/learn/${resume.slug}`}>
              <span className="resume-k">{resumed ? 'เรียนต่อจากครั้งก่อน' : 'เริ่มหรือทำต่อ'}</span>
              <span className="resume-t">บท {resume.no} · {resume.title}</span>
              <span className="resume-p">{progressLine(progress[resume.slug], resume.answers.length)}</span>
              <span className="resume-go">เปิดบทนี้ →</span>
            </Link>
          )}
          <p className="sb-cap">คะแนนต่อบท (ข้อที่ถูก เทียบกับทั้งบท)</p>
          <ul className="sb-chapters">
            {open.map((c) => {
              const p = progress[c.slug];
              return (
                <li key={c.slug}>
                  <span className="sb-no">{c.no}</span>
                  <span className="sb-t" title={c.en}>{c.en}</span>
                  <span className="sb-bar" aria-hidden="true"><b style={{ width: `${pct(p)}%` }} /></span>
                  <span className="sb-v">{p?.done ? `${pct(p)}%` : '—'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Ring({ value, label, sub }: { value: number; label: string; sub: string }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring">
      <svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true">
        <circle cx="36" cy="36" r={r} className="ring-bg" />
        <circle cx="36" cy="36" r={r} className="ring-fg" strokeDasharray={`${(value / 100) * c} ${c}`} transform="rotate(-90 36 36)" />
      </svg>
      <div><strong>{value}%</strong><span>{label}</span><small>{sub}</small></div>
    </div>
  );
}

function progressLine(p: P | undefined, total: number) {
  if (!p || !p.done) return `ยังไม่ได้ทำ quiz (${total} ข้อ)`;
  if (p.done >= total) return `quiz ครบแล้ว คะแนน ${pct(p)}% (ถูก ${p.right}/${total})`;
  return `quiz ตอบแล้ว ${p.done}/${total} ถูก ${p.right}`;
}

function OpenCard({ c, p, certName }: { c: CardData; p?: P; certName: Record<string, string> }) {
  const done = p?.done ?? 0;
  const total = c.answers.length;
  return (
    <Link href={`/learn/${c.slug}`} className="card is-open">
      <div className="card-top">
        <span className="card-no">{c.no}</span>
        <span className={done >= total && total ? 'pill s-done' : 'pill s-open'}>{done >= total && total ? `คะแนน ${pct(p)}%` : STATUS.open}</span>
      </div>
      <h4>{c.title}</h4>
      <p className="card-en">{c.en}</p>
      <p className="card-sum">{c.summary}</p>
      <ul className="tags">{c.topics.map((t) => <li key={t}>{t}</li>)}</ul>
      <p className="card-meta">{c.diagrams} แผนภาพ · {c.labs} ห้องทดลอง · {total} ข้อ{c.minutes ? ` · ~${c.minutes} นาที` : ''}</p>
      <div className="bar">
        <span>{progressLine(p, total)}</span>
        <i aria-hidden="true"><b style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></i>
      </div>
      <p className="card-certs">{c.certs.map((id) => certName[id]).join(' · ')}</p>
      <span className="card-go">{done ? 'ทำต่อ →' : 'เริ่มบทนี้ →'}</span>
    </Link>
  );
}

function PlanRow({ c, certName }: { c: CardData; certName: Record<string, string> }) {
  const body = (
    <>
      <span className="plan-no">{c.no}</span>
      <span className="plan-main">
        <span className="plan-t">{c.title}</span>
        <span className="plan-sum">{c.summary}</span>
        <span className="plan-certs">{c.certs.map((id) => certName[id]).join(' · ')}</span>
      </span>
      <span className="plan-side">
        <span className={`pill s-${c.status}`}>{STATUS[c.status]}</span>
        {c.overview && <span className="plan-go">อ่านภาพรวม →</span>}
      </span>
    </>
  );
  return c.overview
    ? <Link className="plan-row is-link" href={`/learn/${OVERVIEW}#${c.overview}`}>{body}</Link>
    : <div className="plan-row">{body}</div>;
}

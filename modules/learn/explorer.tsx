'use client';

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Cert, CertId, Chapter } from "./catalog";
import { lastVisited, type Progress as P, readAnswers, score } from "./progress";

export type CardData = Chapter & { diagrams: number; labs: number; answers: number[] };
export type TrackData = { id: string; title: string; en: string; blurb: string; chapters: CardData[] };
type Progress = Record<string, P>;

const OVERVIEW = "00-auth-architecture";

const STATUS = { open: "อ่านได้", next: "บทถัดไป", planned: "เร็วๆ นี้" } as const;

/** Course index: search, cert filter, tracks and per-chapter progress (learning cell first, this browser as fallback). */
export default function Explorer({ tracks, certs, saved }: { tracks: TrackData[]; certs: Cert[]; saved: Record<string, P> }) {
  const [q, setQ] = useState("");
  const [cert, setCert] = useState<CertId | "all">("all");
  const [progress, setProgress] = useState<Progress>({});
  const [last, setLast] = useState<string | null>(null);

  useEffect(() => {
    const p: Progress = {};
    for (const t of tracks) {
      for (const c of t.chapters) {
        if (!c.answers.length) continue;
        const local = score(readAnswers(c.slug), c.answers);
        const server = saved[c.slug];
        p[c.slug] = server && server.done > local.done ? server : local;
      }
    }
    setProgress(p);
    setLast(lastVisited());
  }, [tracks, saved]);

  const certName = useMemo(() => Object.fromEntries(certs.map((c) => [c.id, c.short])), [certs]);
  const all = tracks.flatMap((t) => t.chapters);
  const lastCh = all.find((c) => c.slug === last && c.status === "open");

  const match = (c: CardData) => {
    if (cert !== "all" && !c.certs.includes(cert)) return false;
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return [c.title, c.en, c.summary, c.no, ...c.topics, ...c.certs.map((id) => certName[id])].join(" ").toLowerCase().includes(needle);
  };
  const shown = tracks.map((t) => ({ ...t, chapters: t.chapters.filter(match) })).filter((t) => t.chapters.length);
  const count = shown.reduce((n, t) => n + t.chapters.length, 0);

  return (
    <>
      <section className="wrap sec" id="learn">
        {lastCh && (
          <Link className="resume" href={`/learn/${lastCh.slug}`}>
            <span className="resume-k">เรียนต่อจากครั้งก่อน</span>
            <span className="resume-t">บทที่ {lastCh.no} · {lastCh.title}</span>
            <ProgressText p={progress[lastCh.slug]} />
            <span className="resume-go">เปิดบทนี้ →</span>
          </Link>
        )}
        <div className="sec-head">
          <h2>บทเรียน</h2>
          <p className="muted">{count} บทจาก {all.length}</p>
        </div>
        <div className="filters">
          <label className="search" htmlFor="q">
            <span className="sr">ค้นหาบทเรียน</span>
            <input id="q" type="search" placeholder="ค้นหา เช่น Kerberos, mTLS, RBAC" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <fieldset className="chips"><legend className="sr-only">กรองตาม cert</legend>
            <button type="button" className={cert === "all" ? "chip on" : "chip"} onClick={() => setCert("all")}>ทุก cert</button>
            {certs.map((c) => (
              <button key={c.id} type="button" className={cert === c.id ? "chip on" : "chip"} aria-pressed={cert === c.id} onClick={() => setCert(c.id)}>
                {c.short}
              </button>
            ))}
          </fieldset>
        </div>

        {shown.length === 0 && (
          <div className="empty">
            <p>ไม่มีบทที่ตรงกับ “{q || certName[cert as CertId]}”</p>
            <button type="button" className="btn" onClick={() => { setQ(""); setCert("all"); }}>ล้างตัวกรอง</button>
          </div>
        )}

        {shown.map((t) => {
          const full = tracks.find((x) => x.id === t.id)!;
          const open = full.chapters.filter((c) => c.status === "open").length;
          return (
            <div key={t.id} className="track">
              <div className="track-head">
                <div>
                  <p className="eyebrow">Track · {t.en}</p>
                  <h3>{t.title}</h3>
                  <p className="muted">{t.blurb}</p>
                </div>
                <div className="track-meter">
                  <span>{open}/{full.chapters.length} บทเปิดแล้ว</span>
                  <i><b style={{ width: `${(open / full.chapters.length) * 100}%` }} /></i>
                </div>
              </div>
              <ul className="cards">
                {t.chapters.map((c) => (
                  <li key={c.slug}><ChapterCard c={c} p={progress[c.slug]} certName={certName} /></li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <section className="wrap sec" id="certs">
        <div className="sec-head"><h2>เตรียมสอบ cert ไหน</h2><p className="muted">กดเพื่อดูเฉพาะบทที่ออกสอบ cert นั้น</p></div>
        <ul className="certs">
          {certs.map((c) => {
            const n = all.filter((ch) => ch.certs.includes(c.id));
            const o = n.filter((ch) => ch.status === "open").length;
            return (
              <li key={c.id}>
                <button type="button" className={cert === c.id ? "cert on" : "cert"} onClick={() => { setCert(c.id); document.getElementById("learn")?.scrollIntoView(); }}>
                  <span className="cert-s">{c.short}</span>
                  <span className="cert-n">{c.name}</span>
                  <span className="cert-m">{c.vendor} · {o} บทพร้อมอ่าน / {n.length} บทในแผน</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function ProgressText({ p }: { p?: { done: number; right: number; total: number } }) {
  if (!p || !p.done) return <span className="resume-p">ยังไม่ได้ทำ quiz</span>;
  return <span className="resume-p">quiz ตอบแล้ว {p.done}/{p.total} · ถูก {p.right}</span>;
}

function ChapterCard({ c, p, certName }: { c: CardData; p?: { done: number; right: number; total: number }; certName: Record<string, string> }) {
  const open = c.status === "open";
  const body = (
    <>
      <div className="card-top">
        <span className="card-no">{c.no}</span>
        <span className={`pill s-${c.status}`}>{STATUS[c.status]}</span>
      </div>
      <h4>{c.title}</h4>
      <p className="card-en">{c.en}</p>
      <p className="card-sum">{c.summary}</p>
      <ul className="tags">{c.topics.map((t) => <li key={t}>{t}</li>)}</ul>
      {open && (
        <p className="card-meta">
          {c.diagrams} แผนภาพ · {c.labs} ห้องทดลอง · {c.answers.length} ข้อ quiz{c.minutes ? ` · ประมาณ ${c.minutes} นาที` : ""}
        </p>
      )}
      <p className="card-certs">{c.certs.map((id) => certName[id]).join(" · ")}</p>
      {open && p && p.done > 0 && (
        <div className="bar">
          <i><b style={{ width: `${(p.done / p.total) * 100}%` }} /></i>
          <span>quiz {p.done}/{p.total} · ถูก {p.right}</span>
        </div>
      )}
      <span className="card-go">{open ? "อ่านบทนี้ →" : c.overview ? "อ่านภาพรวมในบท 00 →" : c.status === "next" ? "กำลังเขียน" : "อยู่ในแผน"}</span>
    </>
  );
  if (open) return <Link href={`/learn/${c.slug}`} className="card is-open">{body}</Link>;
  if (c.overview) return <Link href={`/learn/${OVERVIEW}#${c.overview}`} className="card is-preview">{body}</Link>;
  return <div className="card">{body}</div>;
}

import Link from "next/link";
import { CERTS, CONTENT, TRACKS, stats } from './catalog';
import Explorer, { type CardData, type TrackData } from './explorer';
import type { Progress } from './progress';

function cardData(): TrackData[] {
  return TRACKS.map((t) => ({
    id: t.id,
    title: t.title,
    en: t.en,
    blurb: t.blurb,
    chapters: t.chapters.map((c): CardData => {
      const content = CONTENT[c.slug];
      return {
        ...c,
        diagrams: content ? Object.keys(content.flows).length : 0,
        labs: content?.labs ?? 0,
        answers: content ? content.quiz.map((q) => (q as [string, string[], number])[2]) : [],
      };
    }),
  }));
}

/** Course index page body (server component); `saved` is progress read from the learning cell. */
export default function CourseHome({ saved }: { saved: Record<string, Progress> }) {
  const s = stats();
  const tracks = cardData();
  return (
    <div className="home">

      <section className="hero">
        <div className="wrap hero-in">
          <div className="hero-text">
            <p className="eyebrow">Security Lab · Auth Engineering · เตรียมสอบ cert</p>
            <h1>เห็นทุก packet ก่อนเข้าห้องสอบ</h1>
            <p className="lede">
              ไล่ทีละขั้นว่าใครส่งอะไรให้ใคร ใช้ key ตัวไหน และฝั่งรับตรวจอะไร พร้อมห้องทดลอง จุดออกสอบ และ quiz ที่เก็บคะแนนให้
            </p>
            <div className="cta">
              <Link className="btn pri" href="/learn/00-auth-architecture">เริ่มบท 00 ภาพรวม</Link>
              <a className="btn" href="#learn">ดูทั้ง {s.planned} บท</a>
            </div>
            <dl className="stats">
              <div><dt>บทที่เปิด</dt><dd>{s.chapters}<small>/{s.planned}</small></dd></div>
              <div><dt>แผนภาพทีละขั้น</dt><dd>{s.diagrams}</dd></div>
              <div><dt>ห้องทดลอง</dt><dd>{s.labs}</dd></div>
              <div><dt>ข้อ quiz</dt><dd>{s.questions}</dd></div>
            </dl>
          </div>
          <HeroTrace />
        </div>
      </section>

      <Explorer tracks={tracks} certs={CERTS} saved={saved} />

      <section className="wrap sec" aria-labelledby="how-title">
        <div className="sec-head"><h2 id="how-title">เรียนแต่ละบทอย่างไร</h2></div>
        <ol className="how">
          <li><b>ดูภาพรวม</b><span>อ่านว่าปัญหาคืออะไร และกลไกนี้อยู่ layer ไหน</span></li>
          <li><b>กดผ่านแผนภาพ</b><span>กดถัดไปทีละขั้น อ่าน payload และสิ่งที่ฝั่งรับตรวจ</span></li>
          <li><b>ลองในห้องทดลอง</b><span>แก้ข้อมูลระหว่างทาง ส่งซ้ำ หรือส่งช้า แล้วดูว่าตกขั้นไหน</span></li>
          <li><b>ทวนจุดออกสอบ แล้วทำ quiz</b><span>ผลบันทึกเข้า learning และขึ้นที่การ์ดบทเรียนหน้านี้</span></li>
        </ol>
      </section>

      <footer className="wrap foot">
        เนื้อหาเพื่อการเรียน ตรวจรายละเอียดกับเอกสารทางการของแต่ละ cert ก่อนสอบ · ผล quiz บันทึกเข้า learning cell และแสดงในหน้าการเรียนรู้
      </footer>
    </div>
  );
}

/** Small sequence diagram used as the hero picture: the course's own notation. */
function HeroTrace() {
  const rows = [
    { y: 92, x1: 70, x2: 330, cls: "wire", label: "ClientHello · key_share" },
    { y: 140, x1: 330, x2: 70, cls: "key", label: "{Certificate}{CertificateVerify}" },
    { y: 188, x1: 70, x2: 330, cls: "key", label: "{Certificate}{CertificateVerify}" },
    { y: 236, x1: 70, x2: 330, cls: "wire", label: "POST /v1/ledger" },
    { y: 284, x1: 330, x2: 70, cls: "ok", label: "201 Created" },
  ];
  return (
    <figure className="hero-fig" aria-label="ตัวอย่างแผนภาพ mTLS ระหว่าง Billing กับ Finance">
      <svg viewBox="0 0 400 320" role="img" aria-labelledby="hero-trace-title">
        <title id="hero-trace-title">mTLS: Billing และ Finance ส่ง certificate และ CertificateVerify ให้กันก่อนส่ง request</title>
        <defs>
          {["wire", "key", "ok"].map((k) => (
            <marker key={k} id={`h-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" className={`mf-${k}`} />
            </marker>
          ))}
        </defs>
        {[{ x: 70, l: "Billing", s: "client cert" }, { x: 330, l: "Finance", s: "verifier" }].map((a) => (
          <g key={a.l} className="h-act">
            <rect x={a.x - 56} y={14} width={112} height={42} rx={8} />
            <text x={a.x} y={33} textAnchor="middle" className="h-al">{a.l}</text>
            <text x={a.x} y={48} textAnchor="middle" className="h-as">{a.s}</text>
            <line x1={a.x} y1={56} x2={a.x} y2={308} className="h-life" />
          </g>
        ))}
        {rows.map((r, i) => (
          <g key={`${r.label}-${r.y}`} className={`h-row h-${r.cls}`} style={{ animationDelay: `${i * 0.9}s` }}>
            <line x1={r.x1 + (r.x2 > r.x1 ? 3 : -3)} y1={r.y} x2={r.x2 + (r.x2 > r.x1 ? -3 : 3)} y2={r.y} markerEnd={`url(#h-${r.cls})`} />
            <text x={200} y={r.y - 8} textAnchor="middle">{r.label}</text>
          </g>
        ))}
      </svg>
      <figcaption>ตัวอย่างจากบท 12: mTLS ยืนยันกันทั้งสองฝั่ง</figcaption>
    </figure>
  );
}

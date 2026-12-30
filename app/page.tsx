import Link from 'next/link';

import { LinkPending } from '@/components/link-pending';
import { bangkokDate } from '@/lib/cells/core';
import { type ModuleLink, VISIBLE_MODULES } from '@/lib/modules';
import { describe, groupedModules, QUICK_IDS } from '@/lib/nav-groups';
import { requirePageOwner } from '@/lib/page-auth';

const DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

/** "วันเสาร์ที่ 19 ธ.ค. 2569" for today in Bangkok. */
function thaiToday(now = new Date()) {
  const [y, m, d] = bangkokDate(now).split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `วัน${DAYS[weekday]}ที่ ${d} ${MONTHS[m - 1]} ${y + 543}`;
}

function ModuleCard({ module, quick = false }: { module: ModuleLink; quick?: boolean }) {
  const { text } = describe(module);
  const body = (
    <>
      <span className="shell-card-top">
        <strong>{module.label}{module.migrated ? '' : ' ↗'}</strong>
      </span>
      <span className="shell-card-text">{text}</span>
    </>
  );
  const cls = quick ? 'shell-card is-quick' : 'shell-card';
  return module.migrated
    ? <Link className={cls} href={module.href}>{body}<LinkPending /></Link>
    : <a className={cls} href={module.href} target="_blank" rel="noreferrer">{body}</a>;
}

export default async function Home() {
  await requirePageOwner();
  const quick = QUICK_IDS.map((id) => VISIBLE_MODULES.find((m) => m.id === id)).filter((m): m is ModuleLink => Boolean(m));
  const groups = groupedModules();
  return (
    <main className="shell-home">
      <header className="shell-home-head">
        <p className="shell-date">{thaiToday()}</p>
        <h1>Solo Empire</h1>
        <p className="shell-lede">ทุกเรื่องของเราในแอปเดียว แบ่งเป็น {groups.length} หมวด เริ่มจากทางลัดด้านล่าง หรือเลือกจากเมนู</p>
      </header>

      <section className="shell-section" aria-labelledby="quick-title">
        <h2 id="quick-title">เริ่มวันนี้</h2>
        <div className="shell-quick">
          {quick.map((m) => <ModuleCard key={m.id} module={m} quick />)}
        </div>
      </section>

      <nav className="shell-jump" aria-label="ไปที่หมวด">
        {groups.map((g) => <a key={g.id} href={`#g-${g.id}`}>{g.label}<span>{g.modules.length}</span></a>)}
      </nav>

      {groups.map((g) => (
        <section key={g.id} id={`g-${g.id}`} className="shell-section" aria-labelledby={`g-${g.id}-title`}>
          <div className="shell-section-head">
            <h2 id={`g-${g.id}-title`}>{g.label}</h2>
            <p>{g.blurb}</p>
          </div>
          <div className="shell-cards">
            {g.modules.map((m) => <ModuleCard key={m.id} module={m} />)}
          </div>
        </section>
      ))}
    </main>
  );
}

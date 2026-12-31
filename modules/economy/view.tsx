import type { ReactNode } from 'react';

import {
  amount, changeText, checkedAt, type Division, type Economy, hrefFor, isStale, LEVELS, type Level, type Loop, periodText, type Pick, type Series, type Snapshot,
  signed, STATUS, VERDICT, VIEWS, type View, WIND,
} from '@/lib/economy';
import { Heatmap, LineChart, NetworkGraph, resultText, SankeyChart, Spark, Table, Treemap } from './charts';
import { Tips } from './tips';

import './economy.css';

const time = (value: string) => new Intl.DateTimeFormat('th-TH-u-ca-gregory', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' }).format(new Date(value));
const percent = (value: number) => `${Math.round(value * 100)}%`;
const seriesHref = (id: string) => hrefFor('figures', { s: id });
const indexOf = (snapshot: Snapshot) => new Map(snapshot.series.map((s) => [s.id, s]));
const publisher = (snapshot: Snapshot, id: string) => snapshot.sources.find((s) => s.id === id)?.publisher ?? id;

/** Every figure says what it is, whose it is, which period, and how sure we are. */
function Proof({ status, source, period, confidence }: { status: string; source: string; period: string; confidence: number }) {
  return (
    <p className="eco-proof">
      <span className={`eco-tag s-${status}`}>{STATUS[status] ?? status}</span>
      {`ที่มา ${source} · งวด ${periodText(period)} · มั่นใจ ${percent(confidence)}`}
    </p>
  );
}

function Choices({ label, items, current }: { label: string; items: Array<{ id: string; text: string; href: string }>; current: string }) {
  return (
    <nav className="eco-choices" aria-label={label}>
      {items.map((i) => <a key={i.id} href={i.href} aria-current={i.id === current ? 'true' : undefined}>{i.text}</a>)}
    </nav>
  );
}

function Section({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return <section className="eco-section"><h2>{title}</h2>{lead && <p className="eco-lead">{lead}</p>}{children}</section>;
}

const WAY: Record<string, string> = { in: 'เงินเข้า', out: 'เงินออก', flat: 'นิ่ง' };
function way(direction: string): string {
  const turned = direction.startsWith('turned-');
  const [base, speed] = direction.replace('turned-', '').split('-');
  const pace = turned ? ' (กลับทิศจากปีก่อน)' : speed === 'more' ? ' มากกว่าปีก่อน' : speed === 'less' ? ' น้อยกว่าปีก่อน' : '';
  return `${WAY[base] ?? 'ไม่รู้'}${pace}`;
}
const ASSET_WAY: Record<string, string> = { in: '▲ เข้า', out: '▼ ออก', mixed: '◆ แต่ละกลุ่มไปคนละทาง', unknown: '– ไม่มีตัวเลขเงินเข้าออก', flat: '■ นิ่ง' };

function Assets({ snapshot }: { snapshot: Snapshot }) {
  const byId = indexOf(snapshot);
  const price = (id?: string) => { const s = id ? byId.get(id) : undefined; return s ? <a href={seriesHref(s.id)}>{changeText(s.latest)}</a> : '–'; };
  return (
    <ul className="eco-assets">
      {snapshot.assets.map((a) => (
        <li key={a.asset}>
          <div><b>{a.name}</b><span>{ASSET_WAY[a.direction] ?? a.direction}</span></div>
          <div className="eco-buyers">
            {a.flows.map((f) => {
              const s = byId.get(f.series);
              return <a key={f.series} href={seriesHref(f.series)} data-tip={s ? `${s.name}\n${amount(s.latest.value)} ${s.unit}\n${periodText(s.latest.period)}` : undefined}>{`${f.who}: ${way(f.direction)}`}</a>;
            })}
            {!a.flows.length && <span className="soft">ไม่มีแหล่งฟรีที่นับเงินเข้าออกได้ จึงไม่เดา</span>}
          </div>
          <dl>
            {a.price && <div><dt>ราคาหรือดอกเบี้ย</dt><dd>{price(a.price)}</dd></div>}
            {a.position && <div><dt>กองทุนถือสุทธิ</dt><dd>{price(a.position)}</dd></div>}
          </dl>
        </li>
      ))}
    </ul>
  );
}

function Changes({ snapshot, most }: { snapshot: Snapshot; most: number }) {
  const byId = indexOf(snapshot);
  const rows = snapshot.changes.flatMap((c) => { const s = byId.get(c.series); return s ? [{ c, s }] : []; });
  const item = ({ c, s }: (typeof rows)[number]) => (
    <li key={c.series}>
      <a href={seriesHref(s.id)}><b>{s.name}</b><Spark series={s} /></a>
      <p>{`${c.direction === 'up' ? '▲' : '▼'} ${changeText(s.latest)} ${c.pace === 'above' ? 'สูงกว่า' : 'ต่ำกว่า'}ปกติของตัวเอง ${amount(Math.abs(c.unusual))} เท่าของการแกว่งเดิม`}</p>
      <Proof status={s.status} source={publisher(snapshot, s.source)} period={s.latest.period} confidence={c.confidence} />
    </li>
  );
  if (!rows.length) return <p className="eco-note">รอบนี้ไม่มีตัวเลขไหนเปลี่ยนผิดปกติ</p>;
  return (
    <>
      <ul className="eco-changes">{rows.slice(0, most).map(item)}</ul>
      {rows.length > most && <details className="eco-table"><summary>{`ดูที่เหลืออีก ${rows.length - most} เรื่อง`}</summary><ul className="eco-changes">{rows.slice(most).map(item)}</ul></details>}
    </>
  );
}

function Overview({ economy }: { economy: Economy }) {
  const { snapshot, scores } = economy;
  const byId = indexOf(snapshot);
  return (
    <>
      <Section title="เรื่องที่ถามบ่อย: เงินหายไปไหน" lead="แต่ละเรื่องตรวจหลายสาเหตุกับตัวเลขจริง สาเหตุเป็นสมมติฐานเสมอ ไม่ใช่ข้อเท็จจริง">
        <ul className="eco-cases">
          {snapshot.cases.map((c) => {
            const s = byId.get(c.subject);
            const best = c.hypotheses.filter((h) => h.verdict === 'supported');
            return (
              <li key={c.id}>
                <a href={hrefFor('causes', { case: c.id })}><b>{c.title}</b></a>
                <p>{s ? `${amount(s.latest.value)} ${s.unit} · ${changeText(s.latest)}` : 'ยังไม่มีข้อมูล'}</p>
                <p className="soft">{c.small ? 'เปลี่ยนน้อยเกินกว่าจะหาสาเหตุ' : best.length ? `ข้อมูลสนับสนุน: ${best.map((h) => `${h.name} (มั่นใจ ${percent(h.confidence)})`).join(', ')}` : 'ยังบอกสาเหตุไม่ได้'}</p>
              </li>
            );
          })}
        </ul>
      </Section>
      <Section title="ตัวเลขที่เปลี่ยนผิดปกติ" lead="เทียบกับการเปลี่ยนของตัวเองในอดีต ไม่ใช่แค่เพิ่มหรือลด"><Changes snapshot={snapshot} most={6} /></Section>
      {scores && (
        <Section title="ธุรกิจของเราที่ควรทำก่อน" lead="คะแนนรวมศักยภาพที่ประเมินไว้กับทิศของตลาด">
          <ol className="eco-rank">
            {scores.divisions.slice(0, 5).map((d) => <li key={d.id}><a href={hrefFor('business', { d: d.id })}><b>{d.name_th}</b></a><Wind division={d} /><span className="num">{d.score}</span></li>)}
          </ol>
          <p className="eco-more"><a href={hrefFor('business')}>{`ดูครบทั้ง ${scores.divisions.length} ธุรกิจ`}</a></p>
        </Section>
      )}
    </>
  );
}

function Flows({ snapshot, at }: { snapshot: Snapshot; at: Pick }) {
  const flow = snapshot.flows.find((f) => f.id === at.flow);
  return (
    <>
      <Choices label="เลือกแผนภาพ" current={at.flow} items={snapshot.flows.map((f) => ({ id: f.id, text: f.name, href: hrefFor('flows', { flow: f.id }) }))} />
      {flow && (
        <Section title={flow.name} lead={`${flow.unit} · ความหนาของเส้นคือจำนวนเงินที่ต้นทางวัดได้จริง`}>
          <SankeyChart flow={flow} />
          <p className="eco-note">{flow.note}</p>
          <Proof status={flow.status} source={publisher(snapshot, flow.source)} period={flow.period} confidence={flow.confidence} />
        </Section>
      )}
      <Section title="สินทรัพย์ไหนเงินเข้าหรือออก" lead="ไม่มีใครนับผู้ซื้อครบทุกคน จึงบอกชื่อกลุ่มที่วัดได้ในทุกบรรทัด"><Assets snapshot={snapshot} /></Section>
    </>
  );
}

function Industries({ snapshot }: { snapshot: Snapshot }) {
  const spending = snapshot.flows.filter((f) => f.id === 'us-business-spending' || f.id === 'us-consumer-spending');
  return (
    <>
      <Section title="อุตสาหกรรมไหนกำลังโตหรือหด" lead="ตัวเลขของสหรัฐ เพราะเป็นประเทศที่เปิดข้อมูลฟรีครบที่สุด กดตัวเลขเพื่อดูย้อนหลัง"><Heatmap snapshot={snapshot} href={seriesHref} /></Section>
      {spending.map((f) => (
        <Section key={f.id} title={f.name} lead={`${f.unit} · กล่องใหญ่คือเงินมาก สีคือการเปลี่ยนจากปีก่อน`}>
          <Treemap flow={f} series={snapshot.series.filter((s) => s.source === f.source)} href={seriesHref} />
          <Proof status={f.status} source={publisher(snapshot, f.source)} period={f.period} confidence={f.confidence} />
        </Section>
      ))}
    </>
  );
}

function Causes({ snapshot, at }: { snapshot: Snapshot; at: Pick }) {
  const byId = indexOf(snapshot);
  const item = snapshot.cases.find((c) => c.id === at.case);
  const subject = item && byId.get(item.subject);
  return (
    <>
      <Choices label="เลือกเรื่อง" current={at.case} items={snapshot.cases.map((c) => ({ id: c.id, text: c.title, href: hrefFor('causes', { case: c.id }) }))} />
      {item && (
        <Section title={item.title}>
          {subject && (
            <>
              <p className="eco-big">{`${amount(subject.latest.value)} ${subject.unit}`} <small>{changeText(subject.latest)}</small></p>
              <Proof status={subject.status} source={publisher(snapshot, subject.source)} period={subject.latest.period} confidence={subject.confidence} />
            </>
          )}
          {item.small && <p className="eco-note">เปลี่ยนไม่ถึง 1.5% จึงไม่ตัดสินสาเหตุ เพราะแทบไม่มีอะไรให้อธิบาย</p>}
          {item.hypotheses.length > 0 && <NetworkGraph item={item} series={byId} />}
          {item.parts && (
            <Table title="ส่วนไหนทำให้ยอดเปลี่ยน (บวกลบจากตัวเลขจริง ไม่ใช่การเดา)" head={['ส่วน', 'เปลี่ยนจากปีก่อน']}
              rows={[...item.parts.rows.map((r) => ({ key: r.series, cells: [byId.get(r.series)?.name ?? r.series, signed(r.change)] })), { key: 'total', cells: ['รวม', signed(item.parts.total)] }]} />
          )}
          <ol className="eco-causes">
            {item.hypotheses.map((h) => (
              <li key={h.id}>
                <h3>{h.name}</h3>
                <p className="eco-proof"><span className="eco-tag s-hypothesis">{STATUS.hypothesis}</span>{`${VERDICT[h.verdict].mark} ${VERDICT[h.verdict].text}${h.verdict === 'untestable' ? '' : ` · มั่นใจ ${percent(h.confidence)}`}`}</p>
                {h.why && <p>{h.why}</p>}
                {h.ceiling && <p>{`อธิบายได้มากที่สุด ${amount(h.ceiling.share)}% ของเงินที่หาย (${STATUS.estimated}) ถ้ายอดที่เพิ่มของ ${h.ceiling.receivers.map((r) => byId.get(r)?.name ?? r).join(', ')} มาจากเรื่องนี้ทั้งหมด`}</p>}
                {h.signals.length > 0 && (
                  <ul>
                    {h.signals.map((s) => { const x = byId.get(s.series); return <li key={s.series}><a href={seriesHref(s.series)}>{x?.name ?? s.series}</a>{` ${x ? changeText(x.latest) : ''} → ${resultText(s.result)}`}</li>; })}
                  </ul>
                )}
              </li>
            ))}
            <li><h3>ส่วนที่ยังระบุไม่ได้</h3><p className="eco-proof"><span className="eco-tag s-unknown">{STATUS.unknown}</span></p><p>{item.unidentified}</p></li>
          </ol>
        </Section>
      )}
    </>
  );
}

function One({ snapshot, series }: { snapshot: Snapshot; series: Series }) {
  const used = snapshot.cases.filter((c) => c.subject === series.id || c.hypotheses.some((h) => h.signals.some((s) => s.series === series.id)));
  return (
    <Section title={series.name} lead={`${LEVELS[series.level]} · ${snapshot.modules[series.module] ?? series.module} · หน่วย ${series.unit}`}>
      <p className="eco-big">{`${amount(series.latest.value)} ${series.unit}`} <small>{changeText(series.latest)}</small></p>
      <LineChart series={series} />
      {series.note && <p className="eco-note">{series.note}</p>}
      <Proof status={series.status} source={publisher(snapshot, series.source)} period={series.latest.period} confidence={series.confidence} />
      {!series.fresh && <p className="eco-warn">ตัวเลขนี้เก่ากว่ารอบปกติของต้นทาง ห้ามใช้เป็นสถานการณ์ปัจจุบัน</p>}
      {used.length > 0 && <p>{'ใช้ตรวจเรื่อง: '}{used.map((c, i) => <span key={c.id}>{i > 0 && ', '}<a href={hrefFor('causes', { case: c.id })}>{c.title}</a></span>)}</p>}
    </Section>
  );
}

const MOST_ROWS = 60;
function Figures({ snapshot, at }: { snapshot: Snapshot; at: Pick }) {
  const chosen = snapshot.series.find((s) => s.id === at.series);
  const level = at.level || chosen?.level || 'world';
  const inLevel = snapshot.series.filter((s) => s.level === level);
  const module = at.module && inLevel.some((s) => s.module === at.module) ? at.module : '';
  const rows = inLevel.filter((s) => !module || s.module === module);
  const modules = Object.entries(snapshot.modules).filter(([id]) => inLevel.some((s) => s.module === id));
  const row = (s: Series) => (
    <li key={s.id}>
      <a href={hrefFor('figures', { level, ...(module && { module }), s: s.id })} aria-current={s.id === chosen?.id ? 'true' : undefined}>{s.name}</a>
      <Spark series={s} />
      <span className="num">{amount(s.latest.value)}<small>{s.unit}</small></span>
      <span>{changeText(s.latest)}<small>{`${periodText(s.latest.period)}${s.fresh ? '' : ' · เก่าแล้ว'}`}</small></span>
    </li>
  );
  return (
    <>
      {chosen && <One snapshot={snapshot} series={chosen} />}
      <Section title="เจาะจากโลกลงไปถึงบริษัท" lead={`${rows.length} ตัวเลขในระดับนี้`}>
        <Choices label="เลือกระดับ" current={level} items={(Object.keys(LEVELS) as Level[]).map((id) => ({ id, text: `${LEVELS[id]} ${snapshot.series.filter((s) => s.level === id).length}`, href: hrefFor('figures', { level: id }) }))} />
        <Choices label="เลือกหมวด" current={module} items={[{ id: '', text: 'ทุกหมวด', href: hrefFor('figures', { level }) }, ...modules.map(([id, text]) => ({ id, text, href: hrefFor('figures', { level, module: id }) }))]} />
        <ul className="eco-figures">{rows.slice(0, MOST_ROWS).map(row)}</ul>
        {rows.length > MOST_ROWS && <details className="eco-table"><summary>{`ดูที่เหลืออีก ${rows.length - MOST_ROWS} ตัวเลข`}</summary><ul className="eco-figures">{rows.slice(MOST_ROWS).map(row)}</ul></details>}
      </Section>
    </>
  );
}

const Wind = ({ division }: { division: { wind: Division['wind'] } }) => <span className={`eco-wind w-${division.wind}`}>{`${WIND[division.wind].mark} ${WIND[division.wind].text}`}</span>;

/** From figure to work: what was asked, what the owner chose, the task and where its document is. */
function Steps({ loop }: { loop?: Loop }) {
  const { question, task, waiting } = loop ?? {};
  const from = task?.why === 'wind' ? 'เพราะทิศทางตลาดเปลี่ยน' : question && task?.day && task.day < question.day ? 'จากคำตอบครั้งก่อน' : 'จากคำตอบของคุณ';
  if (!question && !task && !waiting) return <><h3>จากตัวเลขสู่งาน</h3><p>ยังไม่มีคำถามหรืองานจากตัวเลขตลาดของธุรกิจนี้</p></>;
  return (
    <>
      <h3>จากตัวเลขสู่งาน</h3>
      <ul className="eco-cover">
        {question && (
          <li><b>คำถามถึงคุณ</b><span>{`ถามเมื่อ ${periodText(question.day)}`}</span>
            <p>{question.effect ? `คุณเลือก: ${question.choice}` : <a href="/decisions">รอคุณเลือกที่หน้าตัดสินใจ</a>}</p></li>
        )}
        {task && (
          <li><b><a href="/tasks">{`งาน #${task.number}`}</a></b><span>{task.day ? `${from} · สร้างเมื่อ ${periodText(task.day)}` : from}</span>
            <p>{task.doc ? <>เอกสารเสร็จแล้ว อยู่ใน<a href="/knowledge">คลังความรู้</a>{` ที่ ${task.doc}`}</> : 'ยังไม่มีเอกสาร'}</p></li>
        )}
        {waiting && <li><b>งานถัดไปรอคิว</b><span>สร้างได้สัปดาห์ละหนึ่งงาน</span></li>}
      </ul>
    </>
  );
}

function DivisionCard({ division, economy }: { division: Division; economy: Economy }) {
  const byId = indexOf(economy.snapshot);
  const names = (ids: string[]) => ids.map((id, i) => <span key={id}>{i > 0 && ', '}<a href={seriesHref(id)}>{byId.get(id)?.name ?? id}</a></span>);
  const cases = economy.snapshot.cases.filter((c) => division.cases.includes(c.id));
  return (
    <Section title={division.name_th} lead={<><Wind division={division} />{` · อันดับ ${division.rank} · ความมั่นใจของสัญญาณตลาด ${percent(division.confidence)}`}</>}>
      <dl className="eco-scores">
        <div><dt>คะแนนรวม</dt><dd>{division.score}</dd></div>
        <div><dt>ศักยภาพที่ประเมินไว้</dt><dd>{division.own ?? '–'}</dd></div>
        <div><dt>ทิศของตลาด</dt><dd>{division.outside ?? '–'}</dd></div>
      </dl>
      <p className="eco-note">{`${economy.scores?.note ?? ''} · คิดเมื่อ ${time(economy.scores?.snapshot_at ?? economy.snapshot.generated_at)} น.`}</p>
      <h3>10 ด้านที่ใช้ดู (0 ถึง 5)</h3>
      <ul className="eco-measures">
        {division.measures.map((m) => (
          <li key={m.id}>
            <span>{m.name}</span>
            <span className="eco-bar" aria-hidden="true"><i style={{ width: `${((m.score ?? 0) / 5) * 100}%` }} /></span>
            <b>{m.score === null ? 'ไม่มีข้อมูล' : amount(m.score)}</b>
            <small>{m.score === null ? '' : m.status === 'observed' ? 'เทียบจากตัวเลขตลาด' : 'เราประเมินเอง'}</small>
            {m.signals.length > 0 && <small className="eco-from">{m.signals.map((s) => `${byId.get(s.series)?.name ?? s.series} (${periodText(s.period)})`).join(' · ')}</small>}
          </li>
        ))}
      </ul>
      {division.helps.length > 0 && <p><b>ช่วยหนุน: </b>{names(division.helps)}</p>}
      {division.hurts.length > 0 && <p><b>เป็นความเสี่ยง: </b>{names(division.hurts)}</p>}
      {cases.length > 0 && <p><b>เรื่องที่เกี่ยว: </b>{cases.map((c, i) => <span key={c.id}>{i > 0 && ', '}<a href={hrefFor('causes', { case: c.id })}>{c.title}</a></span>)}</p>}
      {division.next?.do && <p><b>งานถัดไป: </b>{division.next.do}</p>}
      <Steps loop={economy.scores?.loop?.[division.id]} />
      {division.channels.length > 0 && (
        <Table title={`ช่องทางรายได้ ${division.channels.length} ช่องทาง`} head={['ช่องทาง', 'ตลาด', 'คะแนนตลาด', 'มั่นใจ', 'ที่มาของสัญญาณ']}
          rows={division.channels.map((c) => ({ key: c.code, cells: [`${c.code} ${c.name}`, <Wind key="w" division={c} />, c.outside ?? '–', percent(c.confidence), c.own_signals ? `ของช่องทางเอง ${c.signals.length} ตัวเลข` : 'ใช้ของธุรกิจแม่'] }))} />
      )}
    </Section>
  );
}

function Business({ economy, at }: { economy: Economy; at: Pick }) {
  const { scores } = economy;
  if (!scores) return <p className="eco-note">ยังไม่มีคะแนนของธุรกิจเรา ตัวเลขตลาดส่วนอื่นดูได้ตามปกติ</p>;
  const chosen = scores.divisions.find((d) => d.id === at.division);
  return (
    <>
      {chosen && <DivisionCard division={chosen} economy={economy} />}
      <Section title="ทุกธุรกิจเรียงตามคะแนน (กลุ่มที่ยังไม่เปิดอยู่ท้าย)" lead={`ศักยภาพที่ประเมินไว้ ${100 - scores.outside_share}% ทิศของตลาด ${scores.outside_share}% ใช้ช่วยจัดลำดับ ไม่ได้รับประกันรายได้ · ${scores.note} · คิดเมื่อ ${time(scores.snapshot_at)} น.`}>
        <ol className="eco-rank full">
          {scores.divisions.map((d) => (
            <li key={d.id}>
              <a href={hrefFor('business', { d: d.id })} aria-current={d.id === chosen?.id ? 'true' : undefined}><b>{d.name_th}</b>{d.tier === 'locked' && <small> ยังไม่เปิด</small>}</a>
              <Wind division={d} /><small>{`ศักยภาพ ${d.own ?? '–'} · ตลาด ${d.outside ?? '–'}`}</small><span className="num">{d.score}</span>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}

const READY: Record<string, string> = { ready: '✓ ใช้ได้', partial: '~ มีบางส่วน', missing: '– ยังไม่มี', private: 'อยู่ในแท็บธุรกิจของเรา' };
function Sources({ snapshot }: { snapshot: Snapshot }) {
  return (
    <>
      <Section title="ติดตามอะไรได้แล้ว และยังขาดอะไร">
        <ul className="eco-cover">
          {snapshot.coverage.map((c) => (
            <li key={c.module}><b>{c.name}</b><span>{READY[c.state] ?? c.state}{c.series > 0 && ` · ${c.fresh}/${c.series} ตัวเลขยังใหม่`}</span>
              {c.gaps.map((g) => <p key={g.what}>{`ขาด ${g.what}: ${g.why}`}</p>)}</li>
          ))}
        </ul>
      </Section>
      <Section title={`แหล่งข้อมูล ${snapshot.sources.length} แห่ง`} lead="ทุกแห่งฟรีและอนุญาตให้ใช้ต่อตามเงื่อนไขที่ลิงก์ไว้">
        <ul className="eco-cover">
          {snapshot.sources.map((s) => (
            <li key={s.id}>
              <a href={s.home} target="_blank" rel="noopener noreferrer"><b>{s.publisher}</b></a>
              <span>{`${s.name} · ${s.series} ตัวเลข · มั่นใจ ${percent(s.confidence)} · ${s.state === 'ok' ? '✓ อ่านได้ล่าสุด' : s.series > 0 ? '! อ่านไม่ได้ ใช้ของรอบก่อน' : '! อ่านไม่ได้ และไม่มีของรอบก่อน'}`}</span>
              <p><a href={s.licence_url} target="_blank" rel="noopener noreferrer">{s.licence}</a>{s.resale ? ' · ใช้ในสินค้าขายได้' : ' · ใช้ดูเองเท่านั้น ยังห้ามใส่ในสินค้าขาย'}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="แหล่งที่ดูแล้วไม่ใช้">
        <ul className="eco-cover">{snapshot.refused.map((r) => <li key={r.name}><b>{r.name}</b><p>{r.why}</p></li>)}</ul>
      </Section>
    </>
  );
}

export function EconomyPage({ economy, at }: { economy: Economy; at: Pick }) {
  const { snapshot } = economy;
  return (
    <div className="m-eco">
      <nav className="eco-tabs" aria-label="มุมมอง">
        {(Object.keys(VIEWS) as View[]).map((v) => <a key={v} href={hrefFor(v)} aria-current={v === at.view ? 'page' : undefined}>{VIEWS[v]}</a>)}
      </nav>
      {isStale(economy) && <p className="eco-warn" role="status">ข้อมูลไม่ได้อัปเดตเกิน 3 วัน ตัวเลขอาจไม่ใช่สถานการณ์ปัจจุบัน</p>}
      <Tips>
        {at.view === 'overview' && <Overview economy={economy} />}
        {at.view === 'flows' && <Flows snapshot={snapshot} at={at} />}
        {at.view === 'industries' && <Industries snapshot={snapshot} />}
        {at.view === 'causes' && <Causes snapshot={snapshot} at={at} />}
        {at.view === 'figures' && <Figures snapshot={snapshot} at={at} />}
        {at.view === 'business' && <Business economy={economy} at={at} />}
        {at.view === 'sources' && <Sources snapshot={snapshot} />}
      </Tips>
      <p className="eco-foot">{`ตรวจข้อมูลล่าสุด ${time(checkedAt(economy))} น. · ${snapshot.series.length} ตัวเลขจาก ${snapshot.sources.length} แหล่ง · ไม่ใช่คำแนะนำการลงทุน`}</p>
    </div>
  );
}

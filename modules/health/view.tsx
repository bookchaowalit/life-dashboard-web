import type { HealthView } from '@/lib/cells/life';

const when = (v: unknown) => (v ? String(v).slice(0, 16).replace('T', ' ') : '');
const val = (v: unknown, unit: unknown) => `${Number.isFinite(Number(v)) ? Number(v).toLocaleString('th-TH', { maximumFractionDigits: 2 }) : String(v ?? '')}${unit ? ` ${unit}` : ''}`;

export default function HealthViewComponent({ data }: { data: HealthView }) {
  return (
    <>
      <section className="cells-section">
        <h2>ค่าล่าสุดของแต่ละตัว<small>{data.latest.length} ตัว</small></h2>
        {data.latest.length ? (
          <table className="cells-table">
            <thead><tr><th>ตัวชี้วัด</th><th>ค่าล่าสุด</th><th>เมื่อ</th><th>แหล่งที่มา</th><th>จำนวนบันทึก</th></tr></thead>
            <tbody>
              {data.latest.map((m) => (
                <tr key={m.metric}><td>{m.metric}</td><td>{val(m.row.value, m.row.unit)}</td><td>{when(m.row.recorded_at)}</td><td>{m.row.source}</td><td>{m.count}</td></tr>
              ))}
            </tbody>
          </table>
        ) : <p className="cells-empty">ยังไม่มีข้อมูลสุขภาพ</p>}
      </section>
      {data.recent.length > 0 && (
        <section className="cells-section">
          <h2>บันทึกล่าสุด<small>15 รายการ</small></h2>
          <table className="cells-table">
            <thead><tr><th>เมื่อ</th><th>ตัวชี้วัด</th><th>ค่า</th></tr></thead>
            <tbody>{data.recent.map((r) => <tr key={r.id}><td>{when(r.recorded_at)}</td><td>{r.metric_type}</td><td>{val(r.value, r.unit)}</td></tr>)}</tbody>
          </table>
        </section>
      )}
    </>
  );
}

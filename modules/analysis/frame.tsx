import Link from 'next/link';
import type { ReactNode } from 'react';

import { STATUS } from '@/lib/analysis/kinds';
import type { Project } from '@/lib/analysis/types';

import '@/modules/cells/cells.css';
import './analysis.css';

export const TABS = [
  { id: '', label: 'ภาพรวม' }, { id: 'ba', label: 'BA: ธุรกิจ' }, { id: 'sa', label: 'SA: ระบบ' }, { id: 'trace', label: 'ตามรอย' },
  { id: 'documents', label: 'เอกสาร' }, { id: 'ai', label: 'AI ช่วย' }, { id: 'handover', label: 'ลูกค้าและ Baseline' },
] as const;

export function Frame({ title, subtitle, project, tab, children }: { title: string; subtitle?: string; project?: Project; tab?: string; children: ReactNode }) {
  return (
    <div className="m-cells m-analysis">
      <main className="cells-main">
        <nav className="an-crumbs" aria-label="ตำแหน่ง">
          <Link href="/analysis">งานวิเคราะห์ทั้งหมด</Link>
          {project && <> <span aria-hidden="true">/</span> <Link href={`/analysis/${project.id}`}>{project.name}</Link></>}
        </nav>
        <header className="cells-head"><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</header>
        {project && (
          <nav className="an-tabs" aria-label="ส่วนของโปรเจกต์">
            {TABS.map((t) => <Link key={t.id} href={`/analysis/${project.id}${t.id ? `/${t.id}` : ''}`} aria-current={tab === t.id ? 'page' : undefined}>{t.label}</Link>)}
          </nav>
        )}
        {children}
      </main>
    </div>
  );
}

export const Status = ({ value }: { value: string }) => <span className={`cells-pill st-${value}`}>{STATUS[value] ?? value}</span>;

const DAY = new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric' });
export const day = (value: string) => (Number.isNaN(Date.parse(value)) ? value : DAY.format(new Date(value)));

import { exportPKCS8, generateKeyPair } from 'jose';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { FetchLike } from '../lib/cells/core';
import { buildView, CATALOG_PATH, CHANNELS_PATH, loadIncome, parseCatalog, parseChannels } from '../lib/income';
import { NAV_GROUPS } from '../lib/nav-groups';
import { VISIBLE_MODULES } from '../lib/modules';
import IncomeView from '../modules/income/view';

const CHANNELS = `---
title: Income Channels
---

# Income Channels

## ทุกสาย

| สาย | รหัส INC | เอกสารของสาย | สถานะ | เงินเข้าจริง (บาท, สะสม) | ชั่วโมงสะสม | บาทต่อชั่วโมง |
|---|---|---|---|---|---|---|
| งานประจำ | INC-01 | - | มีรายได้ | ดูสมุดบัญชี | - | - |
| Freelance ไทย (Fastwork) | INC-04, INC-07 | [Income Engine](../plan.md) | มีรายได้ | 142,804 (ปี 2026, ไม่รวมค้างรับ 9,900) | 100 | |
| Freelance ต่างประเทศ | INC-05 | [Global](../g.md) | มีรายได้ | 300 USD (Upwork, ปี 2026) | | |
| สินค้าดิจิทัล | INC-50 | [Playbook](../p.md) | วางแผน | 0 | 25 | |
| Affiliate | INC-73 | [A](../a.md) | วางแผน | 0 | | |

### เงิน Fastwork ปี 2026 แยกตามงาน

| งาน | รหัส INC | บาท |
|---|---|---:|
| SEO รายเดือน | INC-07 | 119,300 |
`;

const CATALOG = `# Income Catalog

## ลำดับชั้น

| ชั้น | คืออะไร | เก็บที่ไหน |
|---|---|---|
| Domain | กลุ่ม | หน้านี้ |

## 1. Employment & Contract — รายได้จากการจ้างงาน

| ID | ประเภท | สถานะ | สาย / เอกสาร |
|---|---|---|---|
| INC-01 | งานประจำ (Full-time Employment) | ทำอยู่ | งานประจำ |
| INC-02 | งานพาร์ตไทม์ | | |

## 5. Digital Products & Intellectual Property — สินค้าดิจิทัล

| ID | ประเภท | สถานะ | สาย / เอกสาร |
|---|---|---|---|
| INC-50 | Digital Templates | วางแผน | สินค้าดิจิทัล |
| INC-60 | IP Licensing | วางแผน | \`opportunities/business/licensing-ip/\` |

## สรุปจำนวน

| กลุ่ม | จำนวน | ทำอยู่ | วางแผน |
|---|---|---|---|
| 1. Employment & Contract | 9 | 4 | 0 |
`;

describe('income parsing', () => {
  it('reads every lane with money, hours and the review flag', () => {
    const lanes = parseChannels(CHANNELS);
    expect(lanes.map((lane) => lane.name)).toEqual(['งานประจำ', 'Freelance ไทย (Fastwork)', 'Freelance ต่างประเทศ', 'สินค้าดิจิทัล', 'Affiliate']);
    const [job, fastwork, upwork, digital, affiliate] = lanes;
    expect(job).toMatchObject({ paid: null, earning: true });
    expect(fastwork).toMatchObject({ codes: ['INC-04', 'INC-07'], paid: 142804, currency: 'บาท', hours: 100, perHour: 1428, needsReview: false });
    expect(upwork).toMatchObject({ paid: 300, currency: 'USD', hours: null, perHour: null });
    expect(digital).toMatchObject({ paid: 0, hours: 25, needsReview: true });
    expect(affiliate.needsReview).toBe(false);
  });

  it('reads catalog groups and statuses, skipping non-catalog tables', () => {
    const groups = parseCatalog(CATALOG);
    expect(groups.map((g) => g.title)).toEqual(['1. Employment & Contract — รายได้จากการจ้างงาน', '5. Digital Products & Intellectual Property — สินค้าดิจิทัล']);
    expect(groups[0].items).toEqual([
      { id: 'INC-01', name: 'งานประจำ (Full-time Employment)', status: 'active', lane: 'งานประจำ' },
      { id: 'INC-02', name: 'งานพาร์ตไทม์', status: 'unseen', lane: '' },
    ]);
    expect(groups[1].items[1].lane).toBe('opportunities/business/licensing-ip/');
    expect(buildView(CHANNELS, CATALOG).counts).toEqual({ active: 1, planned: 2, unseen: 1, total: 4 });
  });
});

describe('income view', () => {
  it('shows totals, the review list, lanes and the filtered catalog', () => {
    const html = renderToStaticMarkup(<IncomeView data={buildView(CHANNELS, CATALOG)} filter="planned" />);
    expect(html).toContain('สินค้าดิจิทัล');
    expect(html).toContain('ทบทวน');
    expect(html).toContain('142,804 บาท');
    expect(html).toContain('300 USD');
    expect(html).toContain('INC-50 Digital Templates');
    expect(html).not.toContain('INC-02 งานพาร์ตไทม์');
    expect(html).toContain('ยังไม่ได้บันทึกชั่วโมงของ 1 สายที่ยังไม่ได้เงิน (Affiliate)');
    expect(html).toContain('<span>สายที่ได้เงินแล้ว</span><strong>3</strong>');
  });

  it('is listed in the money menu group', () => {
    expect(VISIBLE_MODULES.find((m) => m.id === 'income')?.href).toBe('/income');
    expect(NAV_GROUPS.find((g) => g.id === 'money')?.ids).toContain('income');
  });
});

describe('loadIncome', () => {
  const owner = 'owner-sub';
  const session = { sub: owner, tenant_id: 'owner' as const, exp: Math.floor(Date.now() / 1000) + 600 };
  const env = async () => {
    const signing = await generateKeyPair('RS256', { extractable: true });
    return {
      NODE_ENV: 'test', KNOWLEDGE_API_ORIGIN: 'http://127.0.0.1:3430', SOLO_WEB_PUBLIC_ORIGIN: 'https://web.example',
      SOLO_WEB_OWNER_SUBJECTS: JSON.stringify([owner]), SOLO_WEB_SERVICE_PRIVATE_KEY: await exportPKCS8(signing.privateKey),
    };
  };

  it('reads both documents from the store with a knowledge:read token', async () => {
    const seen: string[] = [];
    const fake: FetchLike = async (input, init) => {
      const url = new URL(String(input));
      seen.push(url.searchParams.get('path') ?? '');
      expect(url.pathname).toBe('/api/v1/store/document');
      expect(url.searchParams.get('space')).toBe('knowledge-base');
      expect(String(((init?.headers ?? {}) as Record<string, string>).Authorization)).toMatch(/^Bearer /);
      const content = url.searchParams.get('path') === CHANNELS_PATH ? CHANNELS : CATALOG;
      return new Response(JSON.stringify({ document: { content, encoding: 'utf-8', updated_at: '2026-12-17T11:27:55Z' } }), { status: 200 });
    };
    const result = await loadIncome(session, await env(), fake);
    expect(seen.sort()).toEqual([CATALOG_PATH, CHANNELS_PATH].sort());
    expect(result.ok && result.data.lanes.length).toBe(5);
    expect(result.ok && result.data.updatedAt).toBe('2026-12-17T11:27:55Z');
  });

  it('turns failures into the unavailable state instead of throwing', async () => {
    const denied: FetchLike = async () => new Response('{}', { status: 401 });
    expect(await loadIncome(session, await env(), denied)).toEqual({ ok: false, code: 'unauthorized', cell: 'Knowledge' });
    const down: FetchLike = async () => { throw new Error('down'); };
    expect(await loadIncome(session, await env(), down)).toEqual({ ok: false, code: 'unreachable', cell: 'Knowledge' });
    const noKey = { ...(await env()), SOLO_WEB_SERVICE_PRIVATE_KEY: '' };
    expect(await loadIncome(session, noKey, denied)).toEqual({ ok: false, code: 'not_configured', cell: 'Knowledge' });
  });
});

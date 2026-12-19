import { exportPKCS8, generateKeyPair } from 'jose';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { FetchLike } from '../lib/cells/core';
import { ACCOUNTS_PATH, buildView, CATALOG_PATH, CHANNELS_PATH, loadIncome, parseAccounts, parseCatalog, parseChannels } from '../lib/income';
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
| Freelance ไทย (ตัวอย่าง) | INC-04, INC-07 | [Income Engine](../plan.md) | มีรายได้ | 50,000 (ตัวอย่าง, ไม่รวมค้างรับ 1,000) | 100 | |
| Freelance ต่างประเทศ | INC-05 | [Global](../g.md) | มีรายได้ | 120 USD (ตัวอย่าง) | | |
| สินค้าดิจิทัล | INC-50 | [Playbook](../p.md) | วางแผน | 0 | 20.5 | |
| Affiliate | INC-73 | [A](../a.md) | วางแผน | 0 | | |
| คอร์สตัวอย่าง | INC-51 | - | ยังไม่มีรายได้ | 0 | 25 | |
| งานเขียนตัวอย่าง | INC-52 | - | มีรายได้ | 10 USD | 25 | |

### เงินตัวอย่างปี 2026 แยกตามงาน

| งาน | รหัส INC | บาท |
|---|---|---:|
| งานตัวอย่าง | INC-07 | 10,000 |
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

const ACCOUNTS = `# Account Registry

## ประเภทบัญชี

| ประเภท | ใช้ทำอะไร |
|---|---|
| Personal | สมัครงาน |

## บัญชีทั้งหมด

| ACC | แพลตฟอร์ม | CH | เจ้าของ | ประเภท | INC | อีเมล | สถานะ | ค่าใช้จ่าย | รับเงิน | หลักฐาน |
|---|---|---|---|---|---|---|---|---|---|---|
| ACC-9001 | Example Market | CH-9001 | Owner | Professional | 04, 07 | หลัก | พร้อมใช้ | ตัวอย่าง | โอนเข้าธนาคาร | ตัวอย่าง |
| ACC-9002 | Sample Gigs | CH-9002 | Owner | Professional | 05 | หลัก | สมัครแล้ว | ฟรี | บัตรตัวอย่าง | ตัวอย่าง |
| ACC-9003 | Demo App Store | - | Owner | Developer | 37 | หลัก | \`VERIFY\` (ตัวอย่าง) | 10 USD | \`VERIFY\` | ตัวอย่าง |
| ACC-9004 | Mock Bounty | CH-9003 | Owner | Researcher | 111 | .work | ต้องเปิด | ฟรี | โอน 50–499 USD | ตัวอย่าง |
| ACC-9005 | Test Job Board | - | Owner | Personal | 01, 03 | หลัก | ต้องเปิด \`VERIFY\` (อาจมีแล้ว) | ฟรี | - | - |

## สรุปจำนวน

| | จำนวน |
|---|---|
| มีอยู่แล้ว | 26 บัญชี |
`;

describe('income parsing', () => {
  it('reads every lane with money, hours and the review flag', () => {
    const lanes = parseChannels(CHANNELS);
    expect(lanes.map((lane) => lane.name)).toEqual(['งานประจำ', 'Freelance ไทย (ตัวอย่าง)', 'Freelance ต่างประเทศ', 'สินค้าดิจิทัล', 'Affiliate', 'คอร์สตัวอย่าง', 'งานเขียนตัวอย่าง']);
    const [job, fastwork, upwork, digital, affiliate, course, writing] = lanes;
    expect(job).toMatchObject({ paid: null, earning: true });
    expect(fastwork).toMatchObject({ codes: ['INC-04', 'INC-07'], paid: 50000, currency: 'บาท', hours: 100, perHour: 500, needsReview: false });
    expect(upwork).toMatchObject({ paid: 120, currency: 'USD', hours: null, perHour: null });
    expect(digital).toMatchObject({ paid: 0, hours: 20.5, needsReview: true });
    expect(affiliate.needsReview).toBe(false);
    expect(course).toMatchObject({ earning: false, needsReview: true });
    expect(writing).toMatchObject({ earning: true, perHour: 0.4 });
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

  it('reads accounts by state and never keeps the email column', () => {
    const accounts = parseAccounts(ACCOUNTS);
    expect(accounts.map((a) => [a.id, a.state])).toEqual([
      ['ACC-9001', 'ready'], ['ACC-9002', 'signed_up'], ['ACC-9003', 'unsure'], ['ACC-9004', 'to_open'], ['ACC-9005', 'unsure'],
    ]);
    expect(accounts[3]).toMatchObject({ platform: 'Mock Bounty', kind: 'Researcher', codes: '111', payout: 'โอน 50–499 USD' });
    expect(JSON.stringify(accounts)).not.toContain('.work');
    expect(buildView(CHANNELS, CATALOG, null, ACCOUNTS).accountCounts).toEqual({ to_open: 1, unsure: 2, signed_up: 1, ready: 1, other: 0 });
  });
});

describe('income view', () => {
  it('shows totals, the review list, lanes and the filtered catalog', () => {
    const html = renderToStaticMarkup(<IncomeView data={buildView(CHANNELS, CATALOG)} filter="planned" />);
    expect(html).toContain('สินค้าดิจิทัล');
    expect(html).toContain('ทบทวน');
    expect(html).toContain('<span>20.5 ชั่วโมง</span>');
    expect(html).toContain('50,000 บาท');
    expect(html).toContain('120 USD');
    expect(html).toContain('INC-50 Digital Templates');
    expect(html).not.toContain('INC-02 งานพาร์ตไทม์');
    expect(html).toContain('ยังไม่ได้บันทึกชั่วโมงของ 1 สายที่ยังไม่ได้เงิน (Affiliate)');
    expect(html).toContain('<span>สายที่ได้เงินแล้ว</span><strong>4</strong>');
    expect(html).toContain('<td>0.4 USD</td>');
    expect(html).toContain('อ่านรายการบัญชีไม่ได้ในตอนนี้');
  });

  it('lists accounts to open and the ones to check', () => {
    const html = renderToStaticMarkup(<IncomeView data={buildView(CHANNELS, CATALOG, null, ACCOUNTS)} filter="all" />);
    expect(html).toContain('พร้อมใช้ 1 · สมัครแล้ว 1 · ยังไม่แน่ใจ 2 · ต้องเปิด 1');
    expect(html).toContain('<b>Mock Bounty</b>');
    expect(html).toContain('รับเงิน: โอน 50–499 USD');
    expect(html).not.toContain('รับเงิน: -');
    expect(html).toContain('ยังไม่แน่ใจว่าใช้งานได้');
    expect(html).toContain('<b>Demo App Store</b>');
  });

  it('keeps small amounts and the full account status', () => {
    const channels = CHANNELS.replace('| 10 USD | 25 |', '| 0.04 USD | 25 |');
    const accounts = ACCOUNTS.replace('| ต้องเปิด | ฟรี |', '| ต้องเปิด (เปิด A ก่อน, B รอ) | ฟรี |');
    expect(channels).not.toBe(CHANNELS);
    expect(accounts).not.toBe(ACCOUNTS);
    const html = renderToStaticMarkup(<IncomeView data={buildView(channels, CATALOG, null, accounts)} filter="all" />);
    expect(html).toContain('<td>0.04 USD</td>');
    expect(html).toContain('ต้องเปิด (เปิด A ก่อน, B รอ)</span>');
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
      const path = url.searchParams.get('path');
      const content = path === CHANNELS_PATH ? CHANNELS : path === ACCOUNTS_PATH ? ACCOUNTS : CATALOG;
      return new Response(JSON.stringify({ document: { content, encoding: 'utf-8', updated_at: '2026-12-17T11:27:55Z' } }), { status: 200 });
    };
    const result = await loadIncome(session, await env(), fake);
    expect(seen.sort()).toEqual([ACCOUNTS_PATH, CATALOG_PATH, CHANNELS_PATH].sort());
    expect(result.ok && result.data.lanes.length).toBe(7);
    expect(result.ok && result.data.accounts.length).toBe(5);
    expect(result.ok && result.data.updatedAt).toBe('2026-12-17T11:27:55Z');
  });

  it('still shows lanes when only the account list cannot be read', async () => {
    const partial: FetchLike = async (input) => {
      const path = new URL(String(input)).searchParams.get('path');
      if (path === ACCOUNTS_PATH) return new Response('{}', { status: 404 });
      const content = path === CHANNELS_PATH ? CHANNELS : CATALOG;
      return new Response(JSON.stringify({ document: { content, encoding: 'utf-8' } }), { status: 200 });
    };
    const result = await loadIncome(session, await env(), partial);
    expect(result.ok && result.data.lanes.length).toBe(7);
    expect(result.ok && result.data.accounts).toEqual([]);
  });

  it('shows the unavailable state when a required document is empty or has no table', async () => {
    const serve = (channels: string, catalog: string): FetchLike => async (input) => {
      const path = new URL(String(input)).searchParams.get('path');
      const content = path === CHANNELS_PATH ? channels : path === ACCOUNTS_PATH ? ACCOUNTS : catalog;
      return new Response(JSON.stringify({ document: { content, encoding: 'utf-8' } }), { status: 200 });
    };
    const unavailable = { ok: false, code: 'upstream', cell: 'Knowledge' };
    expect(await loadIncome(session, await env(), serve('', CATALOG))).toEqual(unavailable);
    expect(await loadIncome(session, await env(), serve(CHANNELS, '# หัวข้อ\n\nไม่มีตาราง'))).toEqual(unavailable);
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

'use client';

import type { FileChild, ParagraphChild } from 'docx';
import { useState } from 'react';

import { EVIDENCE, kindLabel, PRIORITY, PROOF_STATE, STAGE, STATUS } from '@/lib/analysis/kinds';
import type { DocumentData } from '@/lib/analysis/types';
import { blocks } from '@/modules/expertise/markdown';

import { draw, toPng } from './diagram';

const FONT = 'TH Sarabun New';
const PAGE_WIDTH = 9026; // A4 less 2.54 cm margins, in twentieths of a point
const PICTURE_WIDTH = 600; // the same width in pixels

type Picture = (source: string) => Promise<{ png: ArrayBuffer; width: number; height: number }>;
const picture: Picture = async (source) => { const drawing = await draw(source); return { ...drawing, png: await toPng(drawing) }; };

/** The document as a Word file, built in the browser: nothing is sent anywhere. */
export async function toWord(data: DocumentData, printed: string, paint: Picture = picture): Promise<Blob> {
  const { Document, Footer, HeadingLevel, ImageRun, Packer, PageNumber, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } = await import('docx');
  const inline = (text: string): ParagraphChild[] => text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((part) => {
    if (/^\*\*.+\*\*$/.test(part)) return new TextRun({ text: part.slice(2, -2), bold: true });
    if (/^`.+`$/.test(part)) return new TextRun({ text: part.slice(1, -1), font: 'Courier New', size: 24 });
    return new TextRun(part.replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '$1 ($2)'));
  });
  const lines = (text: string, mono = false) => new Paragraph({
    spacing: { after: 120 }, children: text.split('\n').map((line, n) => new TextRun({ text: line, break: n ? 1 : 0, ...(mono ? { font: 'Courier New', size: 22 } : {}) })),
  });
  const table = (head: string[], rows: string[][]) => {
    const width = Math.floor(PAGE_WIDTH / head.length);
    const row = (cells: string[], header: boolean) => new TableRow({
      tableHeader: header,
      children: head.map((_, n) => new TableCell({
        width: { size: width, type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 100, right: 100 }, ...(header ? { shading: { fill: 'EEF0EA' } } : {}),
        children: [new Paragraph({ children: header ? [new TextRun({ text: cells[n] ?? '', bold: true })] : inline(cells[n] ?? '') })],
      })),
    });
    return new Table({ width: { size: PAGE_WIDTH, type: WidthType.DXA }, columnWidths: head.map(() => width), rows: [row(head, true), ...rows.map((r) => row(r, false))] });
  };
  const prose = (source: string): FileChild[] => blocks(source).flatMap((b): FileChild[] => {
    if (b.kind === 'heading') return [new Paragraph({ heading: HeadingLevel.HEADING_4, children: inline(b.text) })];
    if (b.kind === 'text') return [new Paragraph({ spacing: { after: 120 }, children: inline(b.text) })];
    if (b.kind === 'code') return [lines(b.text, true)];
    if (b.kind === 'table') return [table(b.head, b.rows), new Paragraph('')];
    return b.items.map((item, n) => new Paragraph({ indent: { left: 480, hanging: 300 }, children: [new TextRun(b.ordered ? `${b.start + n}. ` : '• '), ...inline(item)] }));
  });
  const body = async (format: string, text: string, title: string): Promise<FileChild[]> => {
    if (format === 'openapi') return [lines(text, true)];
    if (format !== 'mermaid') return prose(text);
    try {
      const { png, width, height } = await paint(text);
      const scale = Math.min(1, PICTURE_WIDTH / width, 800 / height);
      const size = { width: Math.round(width * scale), height: Math.round(height * scale) };
      return [new Paragraph({ children: [new ImageRun({ type: 'png', data: png, transformation: size, altText: { name: title, title, description: title } })] })];
    } catch { return [lines(`(วาดแผนภาพไม่ได้)\n${text}`, true)]; }
  };
  const heading = (level: (typeof HeadingLevel)[keyof typeof HeadingLevel], text: string) => new Paragraph({ heading: level, children: [new TextRun(text)] });

  const state = data.approved ? 'อนุมัติครบทุกข้อ' : 'ฉบับร่าง ยังอนุมัติไม่ครบ';
  const children: FileChild[] = [
    heading(HeadingLevel.TITLE, data.title),
    new Paragraph([data.project.name, data.project.client_name, printed, state].filter(Boolean).join(' · ')),
    ...(data.project.summary ? [lines(data.project.summary)] : []),
  ];
  for (const section of data.sections) {
    children.push(heading(HeadingLevel.HEADING_1, section.title));
    for (const item of section.items) {
      const about = [kindLabel(item.kind), STATUS[item.status], `ฉบับที่ ${item.version}`, item.priority && PRIORITY[item.priority], item.source && `ที่มา: ${item.source}`];
      children.push(heading(HeadingLevel.HEADING_2, `${item.key} ${item.title}`), new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: about.filter(Boolean).join(' · '), color: '5A5F57' })] }));
      if (item.body?.trim()) children.push(...await body(item.format, item.body, item.title));
      if (item.acceptance?.trim()) children.push(new Paragraph({ children: [new TextRun({ text: 'เกณฑ์รับงาน', bold: true })] }), lines(item.acceptance));
    }
  }
  if (data.matrix.length) {
    children.push(heading(HeadingLevel.HEADING_1, 'ตารางตามรอยความต้องการ'), table(
      ['ความต้องการ', 'มาจาก', 'แบบ', 'กรณีทดสอบ', 'งานและหลักฐาน', 'ถึงขั้นไหน'],
      data.matrix.map((r) => [`${r.key} ${r.title}`, r.sources.join(', '), r.designs.join(', '), r.tests.join(', '),
        r.evidence.map((e) => `${EVIDENCE[e.kind]} ${e.ref} (${PROOF_STATE[e.state]})`).join(', '), STAGE[r.stage] ?? r.stage]),
    ));
  }
  const style = (size: number) => ({ run: { font: FONT, size, sizeComplexScript: size, bold: true, color: '1D211F' }, paragraph: { spacing: { before: 240, after: 80 }, keepNext: true } });
  const footer = new Footer({ children: [new Paragraph({ children: [new TextRun({ children: [`${data.project.name} · หน้า `, PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES] })] })] });
  return Packer.toBlob(new Document({
    title: data.title, creator: 'Solo Analysis Platform',
    styles: { default: { document: { run: { font: FONT, size: 32, sizeComplexScript: 32 } }, title: style(52), heading1: style(42), heading2: style(36), heading4: style(32) } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, footers: { default: footer }, children,
    }],
  }));
}

export default function ExportBar({ data, printed }: { data: DocumentData; printed: string }) {
  const [state, setState] = useState<'' | 'busy' | 'failed'>('');
  async function word() {
    setState('busy');
    try {
      const url = URL.createObjectURL(await toWord(data, printed));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${data.project.slug}-${data.document}.docx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setState('');
    } catch { setState('failed'); }
  }
  return (
    <>
      <button type="button" className="primary" onClick={() => window.print()}>พิมพ์หรือบันทึกเป็น PDF</button>
      <button type="button" disabled={state === 'busy'} onClick={() => { void word(); }}>{state === 'busy' ? 'กำลังสร้างไฟล์…' : 'ดาวน์โหลด Word'}</button>
      {state === 'failed' && <span className="cells-danger" role="alert">สร้างไฟล์ Word ไม่สำเร็จ ลองใหม่อีกครั้ง</span>}
    </>
  );
}

/**
 * The small part of Markdown the lessons use, as React elements (never as raw HTML): headings, paragraphs,
 * lists, tables, code blocks, bold, inline code and https links. Anything else shows as plain text.
 */
import type { ReactNode } from 'react';
import { rowsWithKeys } from '@/lib/row-keys';

export type Block =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'code'; text: string };

const ITEM = /^\s*(?:[-*]|(\d+)\.)\s+(.*)$/;
const RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));

export function blocks(source: string): Block[] {
  const lines = source.split('\n');
  const out: Block[] = [];
  let i = 0;
  const starts = (n: number) => /^(#{1,6} |```)/.test(lines[n]) || ITEM.test(lines[n]) || (lines[n].includes('|') && RULE.test(lines[n + 1] ?? ''));
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('```')) {
      const end = lines.findIndex((l, n) => n > i && l.startsWith('```'));
      const stop = end < 0 ? lines.length : end;
      out.push({ kind: 'code', text: lines.slice(i + 1, stop).join('\n') });
      i = stop + 1;
      continue;
    }
    const heading = /^(#{1,6}) (.+)$/.exec(line);
    if (heading) { out.push({ kind: 'heading', level: heading[1].length, text: heading[2].trim() }); i++; continue; }
    if (line.includes('|') && RULE.test(lines[i + 1] ?? '')) {
      const head = cells(line);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].includes('|') && lines[i].trim(); i++) rows.push(cells(lines[i]));
      out.push({ kind: 'table', head, rows });
      continue;
    }
    const first = ITEM.exec(line);
    if (first) {
      const ordered = first[1] !== undefined;
      const items: string[] = [];
      for (; i < lines.length && lines[i].trim(); i++) {
        const item = ITEM.exec(lines[i]);
        if (item && (item[1] !== undefined) !== ordered) break;
        if (item) items.push(item[2]);
        else if (starts(i)) break;
        else items[items.length - 1] += ` ${lines[i].trim()}`;
      }
      out.push({ kind: 'list', ordered, start: ordered ? Number(first[1]) : 1, items });
      continue;
    }
    const text = [line.trim()];
    for (i++; i < lines.length && lines[i].trim() && !starts(i); i++) text.push(lines[i].trim());
    out.push({ kind: 'text', text: text.join(' ') });
  }
  return out;
}

/** Bold, inline code and links inside one line of text. */
export function Inline({ text }: { text: string }): ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/);
  return rowsWithKeys(parts, (part) => [part]).map(({ key, row: part }) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return <code key={key}>{part.slice(1, -1)}</code>;
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return <strong key={key}><Inline text={part.slice(2, -2)} /></strong>;
    const link = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(part);
    if (link) return <a key={key} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
    return part;
  });
}

function BlockView({ block }: { block: Block }) {
  if (block.kind === 'heading') {
    // The page title is the only h1, so a lesson starts at h2.
    const Tag = block.level <= 2 ? 'h2' : 'h3';
    return <Tag><Inline text={block.text} /></Tag>;
  }
  if (block.kind === 'text') return <p><Inline text={block.text} /></p>;
  if (block.kind === 'code') return <pre><code>{block.text}</code></pre>;
  if (block.kind === 'list') {
    const items = rowsWithKeys(block.items, (item) => [item]).map(({ key, row: item }) => <li key={key}><Inline text={item} /></li>);
    return block.ordered ? <ol start={block.start}>{items}</ol> : <ul>{items}</ul>;
  }
  return (
    <div className="exp-table">
      <table>
        <thead><tr>{rowsWithKeys(block.head, (c) => [c]).map(({ key, row: c }) => <th key={key} scope="col"><Inline text={c} /></th>)}</tr></thead>
        <tbody>
          {rowsWithKeys(block.rows, (row) => row).map(({ key: rowKey, row }) => (
            <tr key={rowKey}>{rowsWithKeys(row, (c) => [c]).map(({ key, row: c }) => <td key={key}><Inline text={c} /></td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const isKey = (block: Block) => block.kind === 'heading' && block.level === 2 && block.text.startsWith('เฉลย');

/** A lesson. The answers to its exercises stay folded until the reader opens them. */
export function Markdown({ source }: { source: string }) {
  const all = blocks(source);
  const at = all.findIndex(isKey);
  const next = at < 0 ? -1 : all.findIndex((b, i) => i > at && b.kind === 'heading' && b.level <= 2);
  const end = next < 0 ? all.length : next;
  const show = (list: Block[]) => rowsWithKeys(list, (b) => [JSON.stringify(b)]).map(({ key, row }) => <BlockView key={key} block={row} />);
  if (at < 0) return <>{show(all)}</>;
  return (
    <>
      {show(all.slice(0, at))}
      <details className="exp-key">
        <summary>{(all[at] as { text: string }).text}</summary>
        <div>{show(all.slice(at + 1, end))}</div>
      </details>
      {show(all.slice(end))}
    </>
  );
}

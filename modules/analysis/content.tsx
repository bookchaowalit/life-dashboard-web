import { operations } from '@/lib/analysis/kinds';
import { rowsWithKeys } from '@/lib/row-keys';
import { Markdown } from '@/modules/expertise/markdown';

import { Diagram } from './diagram';

/** The text of an artifact as its format asks: prose, a drawing or an API contract. Never raw HTML. */
export function Content({ format, body, title }: { format: string; body: string | null; title: string }) {
  if (!body?.trim()) return <p className="cells-empty">ยังไม่มีเนื้อหา</p>;
  if (format === 'mermaid') return <Diagram source={body} title={title} />;
  if (format !== 'openapi') return <div className="an-prose"><Markdown source={body} /></div>;
  const found = operations(body);
  return (
    <div className="an-prose">
      {found.length > 0 && (
        <div className="exp-table">
          <table>
            <thead><tr><th scope="col">Method</th><th scope="col">Path</th><th scope="col">ทำอะไร</th></tr></thead>
            <tbody>{rowsWithKeys(found, (o) => [o.method, o.path]).map(({ key, row }) => <tr key={key}><td><code>{row.method}</code></td><td><code>{row.path}</code></td><td>{row.summary}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <details className="an-more"><summary>ดูสัญญา OpenAPI ทั้งฉบับ</summary><pre><code>{body}</code></pre></details>
    </div>
  );
}

/** Acceptance criteria keep their lines: Given / When / Then read as three steps. */
export function Acceptance({ text }: { text: string | null }) {
  if (!text?.trim()) return null;
  return <div className="an-acceptance"><strong>เกณฑ์รับงาน</strong><p>{text}</p></div>;
}

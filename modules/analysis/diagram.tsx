'use client';

import { useEffect, useId, useState } from 'react';

export interface Drawing { url: string; width: number; height: number }

/** The SVG with its own size, as an address for an <img>. As an image it can run no script and load nothing. */
export function drawingFrom(svg: string): Drawing {
  const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
  const box = (root.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  const width = Math.max(1, Math.ceil(box[2] || Number.parseFloat(root.getAttribute('width') ?? '') || 800));
  const height = Math.max(1, Math.ceil(box[3] || Number.parseFloat(root.getAttribute('height') ?? '') || 600));
  root.setAttribute('width', String(width));
  root.setAttribute('height', String(height));
  root.style.removeProperty('max-width');
  return { url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(root))}`, width, height };
}

let drawn = 0;
/** Draws Mermaid text. The library is loaded on first use; text it cannot read throws with its message. */
export async function draw(source: string): Promise<Drawing> {
  const { default: mermaid } = await import('mermaid');
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', suppressErrorRendering: true });
  drawn += 1;
  const { svg } = await mermaid.render(`an-diagram-${drawn}`, source);
  return drawingFrom(svg);
}

/** A picture of the drawing for Word, twice its size so that it stays sharp in print. */
export async function toPng({ url, width, height }: Drawing): Promise<ArrayBuffer> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const scale = Math.min(2, 8000 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  if (!blob) throw new Error('png');
  return blob.arrayBuffer();
}

const plain = (error: unknown) => (error instanceof Error ? error.message.split('\n').slice(0, 4).join('\n').slice(0, 400) : 'วาดไม่ได้');

/** A diagram and the state of drawing it. While the text is being edited, the last good picture stays. */
export function Diagram({ source, title }: { source: string; title: string }) {
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [error, setError] = useState('');
  const [full, setFull] = useState(false);
  const label = useId();
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      if (!source.trim()) { setDrawing(null); setError('ยังไม่มีเนื้อหาให้วาด'); return; }
      draw(source).then((next) => { if (live) { setDrawing(next); setError(''); } }, (reason: unknown) => { if (live) setError(plain(reason)); });
    }, 300);
    return () => { live = false; clearTimeout(timer); };
  }, [source]);
  return (
    <figure className="an-diagram" aria-labelledby={label}>
      {drawing && (
        <>
          <div className="an-diagram-bar">
            <button type="button" aria-pressed={full} onClick={() => setFull((v) => !v)}>{full ? 'ย่อให้พอดี' : 'ขนาดจริง'}</button>
            <a className="an-button" href={drawing.url} download={`${title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'diagram'}.svg`}>ดาวน์โหลด SVG</a>
          </div>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a wide drawing scrolls sideways, and the keyboard must reach it */}
          <section className={full ? 'an-diagram-view is-full' : 'an-diagram-view'} aria-label={`แผนภาพ ${title}`} tabIndex={0}>
            {/* biome-ignore lint/performance/noImgElement: a data address, nothing to optimise */}
            <img src={drawing.url} width={drawing.width} height={drawing.height} alt={title} />
          </section>
        </>
      )}
      {!drawing && !error && <p className="cells-empty">กำลังวาด…</p>}
      {error && <pre className="an-diagram-error" role="status">{drawing ? 'ข้อความล่าสุดยังวาดไม่ได้ ภาพด้านบนเป็นฉบับก่อนหน้า\n' : 'ยังวาดไม่ได้\n'}{error}</pre>}
      <figcaption id={label} className="shell-sr">{title}</figcaption>
    </figure>
  );
}

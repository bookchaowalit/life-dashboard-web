// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import KnowledgeClient from "../modules/knowledge/client";
import type { Detail, Document, Overview } from "../modules/knowledge/api";
import { byText, click, flush, type Mounted, mount, stubFetch, text, type } from "./support/dom";

const doc = (path: string, title: string, extra: Partial<Document> = {}): Document => ({
  id: path, path, title, description: `${title} (made-up)`, document_type: "guide", status: "active", root_area: "knowledge",
  tags: [], has_frontmatter: true, internal_link_count: 0, created: null, updated: "2026-01-02", parent: null, related_count: 0, ...extra,
});
const A = doc("knowledge/alpha.md", "Alpha note", { tags: ["demo"], related_count: 2, internal_link_count: 3 });
const B = doc("knowledge/beta.md", "Beta note");
const C = doc("knowledge/gamma.md", "Gamma note");
const D = doc("knowledge/delta.md", "Delta child");
const OVERVIEW: Overview = {
  schema_version: "solo-empire.knowledge.v1", generated_at: "2026-01-01T00:00:00Z", catalog: { modified_at: "2026-01-01", excluded_records: 0 },
  summary: { documents_total: 3, documents_matched: 3, root_areas: 1, linked_documents: 2, graph_edges: 2, with_frontmatter: 3 },
  shelves: [{ key: "knowledge", label: "knowledge", count: 3, linked: 2 }],
  signals: { document_types: [{ value: "guide", count: 3 }], statuses: [{ value: "active", count: 3 }], top_tags: [{ value: "demo", count: 1 }] },
  documents: [A, B, C],
};
const DETAIL: Detail = {
  document: { ...A, related: [B.path], children: [D.path], aliases: [] },
  neighbors: [
    { relation: "parent", document: C }, { relation: "related", document: B }, { relation: "child", document: D },
  ],
};

let view: Mounted;
let scrolled: number;
let narrow: boolean;
const detailPaths = (calls: { url: string }[]) => calls.filter((c) => c.url.includes("/document?path=")).map((c) => decodeURIComponent(c.url.split("path=")[1]));

beforeEach(() => {
  scrolled = 0; narrow = false;
  Element.prototype.scrollIntoView = () => { scrolled += 1; };
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: narrow, media: query }));
});
afterEach(async () => { await view?.unmount(); vi.unstubAllGlobals(); });

describe("FL-050 open a knowledge document", () => {
  it("opens the chosen document by its path and shows the parent, related and child documents", async () => {
    const api = stubFetch([["GET", "/api/knowledge/v1/knowledge/document", DETAIL], ["GET", "/api/knowledge/v1/knowledge", OVERVIEW]]);
    vi.stubGlobal("fetch", api.fn);
    view = await mount(<KnowledgeClient />); await flush();
    expect(text(view.container)).toContain("Alpha note");
    expect(text(view.container)).toContain("เลือกเรื่องที่อยากรู้");
    await click(byText(view.container, "button.document-row", "Alpha note")); await flush();
    expect(detailPaths(api.calls)).toEqual(["knowledge/alpha.md"]);
    const inspector = view.container.querySelector("aside.inspector")!;
    expect(text(inspector)).toContain("Alpha note (made-up)");
    const relations = [...inspector.querySelectorAll("button.relation")].map((b) => [b.querySelector("small")!.textContent, b.querySelector("strong")!.textContent]);
    expect(relations).toEqual([["อยู่ภายใต้", "Gamma note"], ["เกี่ยวข้อง", "Beta note"], ["เอกสารย่อย", "Delta child"]]);
    // A related document opens in turn.
    await click(byText(inspector, "button.relation", "Beta note")); await flush();
    expect(detailPaths(api.calls)).toEqual(["knowledge/alpha.md", "knowledge/beta.md"]);
  });

  it("encodes special characters of the path in the request", async () => {
    const odd = doc("knowledge/a b&c.md", "Odd name");
    const api = stubFetch([["GET", "/api/knowledge/v1/knowledge/document", DETAIL], ["GET", "/api/knowledge/v1/knowledge", { ...OVERVIEW, documents: [odd] }]]);
    vi.stubGlobal("fetch", api.fn);
    view = await mount(<KnowledgeClient />); await flush();
    await click(byText(view.container, "button.document-row", "Odd name")); await flush();
    expect(api.calls.some((c) => c.url.endsWith("path=knowledge%2Fa%20b%26c.md"))).toBe(true);
  });

  it("scrolls to the detail on a narrow screen only", async () => {
    vi.stubGlobal("fetch", stubFetch([["GET", "/api/knowledge/v1/knowledge/document", DETAIL], ["GET", "/api/knowledge/v1/knowledge", OVERVIEW]]).fn);
    view = await mount(<KnowledgeClient />); await flush();
    await click(byText(view.container, "button.document-row", "Alpha note")); await flush();
    expect(scrolled).toBe(0);
    narrow = true;
    await click(byText(view.container, "button.document-row", "Beta note")); await flush();
    expect(scrolled).toBe(1);
  });

  it("asks for access again when the document call answers 401, and shows the error when it cannot open", async () => {
    let status = 401;
    const api = stubFetch([
      ["GET", "/api/knowledge/v1/knowledge/document", () => new Response(JSON.stringify({ error: { message: status === 401 ? "expired" : "ไม่พบเอกสาร" } }), { status })],
      ["GET", "/api/knowledge/v1/knowledge", OVERVIEW],
    ]);
    vi.stubGlobal("fetch", api.fn);
    view = await mount(<KnowledgeClient />); await flush();
    await click(byText(view.container, "button.document-row", "Alpha note")); await flush();
    expect(text(view.container)).toContain("สิทธิ์ของ token หมดอายุ");
    expect(view.container.querySelector("form.access input#access")).not.toBeNull();
    status = 404;
    await click(byText(view.container, "button.document-row", "Beta note")); await flush();
    expect(view.container.querySelector("aside.inspector [role=alert]")?.textContent).toContain("ไม่พบเอกสาร");
  });

  it("sends what the owner types in the access form as a Bearer header", async () => {
    const typed = "demo-value";
    let sent = "";
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
      sent = String((init?.headers as Record<string, string> | undefined)?.["Authorization"] ?? "");
      return sent ? Response.json(OVERVIEW) : Response.json({ error: { message: "no access" } }, { status: 401 });
    });
    view = await mount(<KnowledgeClient />); await flush();
    expect(view.container.querySelector("form.access")).not.toBeNull();
    await type(view.container.querySelector("#access"), typed);
    await click(view.container.querySelector("form.access button"));
    await flush();
    expect(sent).toBe(`Bearer ${typed}`);
    expect(text(view.container)).toContain("Alpha note");
  });
});

describe("FL-051 copy the document path", () => {
  const open = async () => {
    vi.stubGlobal("fetch", stubFetch([["GET", "/api/knowledge/v1/knowledge/document", DETAIL], ["GET", "/api/knowledge/v1/knowledge", OVERVIEW]]).fn);
    view = await mount(<KnowledgeClient />); await flush();
    await click(byText(view.container, "button.document-row", "Alpha note")); await flush();
  };
  const status = () => view.container.querySelector(".path-block [role=status]")?.textContent;

  it("copies the open document path to the clipboard and says it is copied", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    await open();
    expect((view.container.querySelector("#source-path") as HTMLTextAreaElement).value).toBe("knowledge/alpha.md");
    await click(byText(view.container, "button", "คัดลอก path")); await flush();
    expect(writeText).toHaveBeenCalledWith("knowledge/alpha.md");
    expect(status()).toBe("คัดลอกแล้ว");
  });

  it("tells the owner to copy by hand when the clipboard refuses", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: async () => { throw new Error("denied"); } } });
    await open();
    await click(byText(view.container, "button", "คัดลอก path")); await flush();
    expect(status()).toContain("เลือก path ด้านล่างเพื่อคัดลอกเอง");
  });

  it("tells the owner to copy by hand when the browser has no clipboard at all", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: undefined });
    await open();
    await click(byText(view.container, "button", "คัดลอก path")); await flush();
    expect(status()).toContain("คัดลอกไม่สำเร็จ");
  });

  it("clears the copied message when another document opens", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: async () => {} } });
    await open();
    await click(byText(view.container, "button", "คัดลอก path")); await flush();
    expect(status()).toBe("คัดลอกแล้ว");
    await click(byText(view.container, "button.relation", "Beta note")); await flush();
    expect(status()).toBe("");
  });
});

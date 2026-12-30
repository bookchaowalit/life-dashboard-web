// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ConsoleClient from "../modules/production/client";
import { byText, click, flush, type Mounted, mount, submit, text, type } from "./support/dom";

// Production Console (FL-060, 062, 064, 065, 066, 072, 073). The hub is replaced by a stub that
// records every call; all names, ids and sizes are made up.
const sha = (c: string) => `sha256:${c.repeat(64)}`;
const ID_A = sha("a"), ID_B = sha("b"), ID_C = sha("c");

const ROW = { artifact_id: ID_A, kind: "chart.svg", filename: "chart.svg", byte_size: 2048, tool_id: "prod-chart", job_id: "job-1", project_id: "demo-1", qa_status: "accepted", created_at: "2026-01-01T00:00:00Z" };
const RECORD = {
  ...ROW, media_type: "image/svg+xml", producer: { tool_id: "prod-chart", tool_version: "1.2", job_id: "job-1" }, lineage: [ID_C],
  qa: { status: "accepted" }, privacy_class: "internal", used_by: [ID_B], sends: [],
};
const LINEAGE = {
  artifact_id: ID_A, kind: "chart.svg", filename: "chart.svg", producer: { tool_id: "prod-chart" },
  inputs: [{ artifact_id: ID_C, kind: "data.csv", filename: "data.csv", producer: { tool_id: "ingest" } }],
};
const PROJECT = { project_id: "demo-1", name: "Demo one", client: "Client A", status: "open", artifacts: 2, approved: 1, created_at: "2026-01-01T00:00:00Z" };
const PROJECT_FILES = [
  { artifact_id: ID_A, kind: "chart.svg", filename: "chart.svg", byte_size: 10, tool_id: "prod-chart", qa_status: "accepted", privacy_class: "internal", review_status: "approved", updated_at: "2026-01-01T00:00:00Z" },
  { artifact_id: ID_B, kind: "report.pdf", filename: "report.pdf", byte_size: 20, tool_id: "prod-report", qa_status: "needs_review", privacy_class: "internal", review_status: "draft", updated_at: "2026-01-01T00:00:00Z" },
];
const FLOW = { flow_id: "flow-1", project_id: "demo-1", status: "waiting_approval", error: null, steps: 2, completed: 1, updated_at: "2026-01-01T00:00:00Z" };
const FLOW_DETAIL = {
  flow_id: "flow-1", project_id: "demo-1", status: "waiting_approval", error: null,
  steps: [
    { step_id: "make", type: "send", handoff: "chart-to-report", status: "completed", output_ids: [ID_B] },
    { step_id: "check", type: "gate", status: "waiting_approval" },
  ],
};

type Call = { url: string; method: string; body: unknown };
let view: Mounted;
let calls: Call[];
let state: { projects: unknown[]; projectDetail: { project: unknown; artifacts: unknown[] }; flows: unknown[]; flowDetail: unknown };
let overrides: Array<[string, RegExp, (call: Call) => Response]>;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const hubError = (status: number, code: string, message: string) => json({ error: { code, message } }, status);

const handlers: Array<[string, RegExp, (call: Call, m: RegExpMatchArray) => Response]> = [
  ["GET", /^\/api\/production\/v1\/health$/, () => json({ status: "ok" })],
  ["GET", /^\/api\/production\/v1\/registry$/, () => json({ kinds: { "chart.svg": { description: "", media_types: [] }, "data.csv": { description: "", media_types: [] } }, tools: { "prod-chart": { produces: [], consumes: [] } } })],
  ["GET", /^\/api\/production\/v1\/artifacts(\?.*)?$/, () => json({ items: [ROW] })],
  ["GET", /^\/api\/production\/v1\/artifacts\/(sha256:[a-f0-9]{64})$/, () => json(RECORD)],
  ["GET", /^\/api\/production\/v1\/artifacts\/(sha256:[a-f0-9]{64})\/lineage$/, () => json(LINEAGE)],
  ["GET", /^\/api\/production\/v1\/projects$/, () => json({ items: state.projects })],
  ["POST", /^\/api\/production\/v1\/projects$/, () => json({ created: true })],
  ["GET", /^\/api\/production\/v1\/projects\/([a-z0-9-]+)$/, () => json(state.projectDetail)],
  ["POST", /^\/api\/production\/v1\/projects\/([a-z0-9-]+)\/review$/, () => json({ from: "draft", to: "in_review" })],
  ["POST", /^\/api\/production\/v1\/projects\/([a-z0-9-]+)\/package$/, () => json({ artifact_id: ID_C, path: "deliveries/demo-1.zip", files: 1 })],
  ["GET", /^\/api\/production\/v1\/flows$/, () => json({ items: state.flows })],
  ["POST", /^\/api\/production\/v1\/flows$/, () => json({ job_id: "job-9", flow_id: "flow-2", status: "queued" })],
  ["GET", /^\/api\/production\/v1\/flows\/([a-z0-9-]+)$/, () => json(state.flowDetail)],
  ["POST", /^\/api\/production\/v1\/flows\/([a-z0-9-]+)\/resume$/, () => json({ job_id: "job-5", flow_id: "flow-1", status: "queued" })],
  ["GET", /^\/api\/production\/v1\/flow-templates$/, () => json({ items: [] })],
  ["GET", /^\/api\/production\/v1\/jobs\/([a-z0-9-]+)$/, () => json({ job_id: "job-5", kind: "flow", status: "completed", error: null, log: [], result: null, created_at: "", updated_at: "" })],
];

beforeEach(() => {
  calls = []; overrides = [];
  state = { projects: [PROJECT], projectDetail: { project: PROJECT, artifacts: PROJECT_FILES }, flows: [FLOW], flowDetail: FLOW_DETAIL };
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const call: Call = { url: String(input), method: String(init?.method ?? "GET"), body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(call);
    for (const [method, pattern, answer] of overrides) if (method === call.method && pattern.test(call.url)) return answer(call);
    for (const [method, pattern, answer] of handlers) {
      const m = call.url.match(pattern);
      if (method === call.method && m) return answer(call, m);
    }
    return hubError(599, "no_route", `no stub for ${call.method} ${call.url}`);
  });
});
afterEach(async () => { await view?.unmount(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const open = async () => { view = await mount(<ConsoleClient />); await flush(); };
const tab = (name: string) => byText(view.container, "[role=tab]", name);
const goTo = async (name: string) => { await click(tab(name)); await flush(); };
const posted = (suffix: string) => calls.filter((c) => c.method === "POST" && c.url.endsWith(suffix));

describe("FL-060 open the production console", () => {
  it("checks the hub, reads the registry and shows the four tabs", async () => {
    await open();
    const urls = calls.map((c) => c.url);
    expect(urls).toContain("/api/production/v1/health");
    expect(urls).toContain("/api/production/v1/registry");
    expect(text(view.container)).toContain("Hub พร้อมใช้งาน");
    expect([...view.container.querySelectorAll("[role=tab]")].map((t) => t.textContent)).toEqual(["คลังไฟล์", "โปรเจกต์", "Flow", "เส้นทางแปลงไฟล์"]);
    expect(tab("คลังไฟล์")?.getAttribute("aria-selected")).toBe("true");
    // The registry fills the library filters.
    const options = [...view.container.querySelectorAll("select")[0].querySelectorAll("option")].map((o) => o.textContent);
    expect(options).toEqual(["ทั้งหมด", "chart.svg", "data.csv"]);
  });

  it("shows only the panel of the selected tab, and arrow keys move the focus between tabs", async () => {
    await open();
    const panels = () => [...view.container.querySelectorAll("[role=tabpanel]")].map((p) => !(p as HTMLElement).hidden);
    expect(panels()).toEqual([true, false, false, false]);
    await goTo("Flow");
    expect(panels()).toEqual([false, false, true, false]);
    const first = tab("คลังไฟล์") as HTMLElement;
    await act(async () => { first.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true })); });
    expect(document.activeElement).toBe(tab("โปรเจกต์"));
    await act(async () => { first.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true })); });
    expect(document.activeElement).toBe(tab("เส้นทางแปลงไฟล์"));
    await act(async () => { first.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true })); });
    expect(document.activeElement).toBe(tab("เส้นทางแปลงไฟล์"));
  });

  it("says the hub is unreachable and how to start it when the health call fails", async () => {
    overrides.push(["GET", /\/v1\/health$/, () => hubError(502, "bad_gateway", "down")]);
    await open();
    expect(text(view.container)).toContain("ติดต่อ Hub ไม่ได้");
    expect(view.container.querySelector("p.notice.error[role=alert]")?.textContent).toContain("python -m production_hub.api");
  });

  it("shows the hub message in the library when hosted has no service token (503 service_auth_unavailable)", async () => {
    overrides.push(["GET", /\/v1\/artifacts(\?.*)?$/, () => hubError(503, "service_auth_unavailable", "บริการนี้ยังไม่มี token")]);
    await open();
    expect(view.container.querySelector(".notice.error")?.textContent).toBe("บริการนี้ยังไม่มี token");
    expect(text(view.container)).not.toContain("ยังไม่มีไฟล์ตามเงื่อนไขนี้"); // the hub's own message is shown instead
  });

  it("reads the library with the filters the owner picks, and shows an empty hint", async () => {
    await open();
    expect(text(view.container)).toContain("chart.svg");
    overrides.push(["GET", /\/v1\/artifacts\?/, () => json({ items: [] })]);
    await type(view.container.querySelectorAll("select")[0], "data.csv"); await flush();
    expect(calls.at(-1)?.url).toBe("/api/production/v1/artifacts?kind=data.csv");
    expect(text(view.container)).toContain("ยังไม่มีไฟล์ตามเงื่อนไขนี้");
  });
});

describe("FL-062 artifact detail and lineage", () => {
  const pick = async () => { await open(); await click(byText(view.container, "button.row", "chart.svg")); await flush(); };

  it("reads the record and its lineage by sha and shows facts, the origin tree and what used it", async () => {
    await pick();
    expect(calls.filter((c) => c.url.includes(ID_A)).map((c) => c.url)).toEqual([
      `/api/production/v1/artifacts/${ID_A}`, `/api/production/v1/artifacts/${ID_A}/lineage`,
    ]);
    const panel = view.container.querySelector("aside .panel")!;
    expect(text(panel)).toContain("prod-chart 1.2");
    expect(text(panel)).toContain("ผ่าน QA");
    expect(text(panel)).toContain("2.0 KB");
    expect(text(panel)).toContain("data.csv");
    expect(panel.querySelector("ul.tree button")?.textContent).toBe("data.csv");
    expect(text(panel)).toContain("ถูกใช้ต่อใน");
    expect(text(panel)).toContain("bbbbbbbbbbbb");
    expect(text(panel)).toContain("ไฟล์ชนิดนี้ยังไม่มีเส้นทางส่งต่อ");
  });

  it("offers a preview of an image and a download of the content", async () => {
    await pick();
    expect(view.container.querySelector("img.preview")?.getAttribute("src")).toBe(`/api/production/v1/artifacts/${ID_A}/content`);
    const link = byText(view.container, "a", "ดาวน์โหลดไฟล์")!;
    expect(link.getAttribute("href")).toBe(`/api/production/v1/artifacts/${ID_A}/content`);
    expect(link.getAttribute("download")).toBe("chart.svg");
  });

  it("gives a download but no picture for a PDF", async () => {
    overrides.push(["GET", /\/artifacts\/sha256:a{64}$/, () => json({ ...RECORD, filename: "report.pdf", media_type: "application/pdf" })]);
    await pick();
    expect(view.container.querySelector("img.preview")).toBeNull();
    expect(byText(view.container, "a", "ดาวน์โหลดไฟล์")).not.toBeNull();
  });

  it("opens an origin file and a user of the file in turn", async () => {
    await pick();
    await click(byText(view.container, "ul.tree button", "data.csv")); await flush();
    expect(calls.some((c) => c.url === `/api/production/v1/artifacts/${ID_C}`)).toBe(true);
    // Back to the first file, then the file that used it (the "used by" link).
    await click(byText(view.container, "ul.tree button", "bbbbbbbbbbbb"));
    await flush();
    expect(calls.some((c) => c.url === `/api/production/v1/artifacts/${ID_B}`)).toBe(true);
    expect(calls.some((c) => c.url === `/api/production/v1/artifacts/${ID_B}/lineage`)).toBe(true);
  });

  it("shows the hub message when the detail cannot be read", async () => {
    overrides.push(["GET", /\/artifacts\/sha256:a{64}$/, () => hubError(404, "not_found", "ไม่พบไฟล์นี้ในคลัง")]);
    await pick();
    expect(view.container.querySelector("aside .notice.error")?.textContent).toBe("ไม่พบไฟล์นี้ในคลัง");
  });
});

describe("FL-064 production project list", () => {
  it("reads the projects when the tab opens and shows approved over total", async () => {
    await open(); await goTo("โปรเจกต์");
    const row = byText(view.container, "button.row", "Demo one")!;
    expect(row.textContent).toContain("1/2 อนุมัติ");
    expect(row.textContent).toContain("demo-1");
    expect(row.textContent).toContain("Client A");
  });

  it("counts a project with no approval data as 0 approved", async () => {
    state.projects = [{ ...PROJECT, approved: null, artifacts: 3 }];
    await open(); await goTo("โปรเจกต์");
    expect(byText(view.container, "button.row", "Demo one")?.textContent).toContain("0/3 อนุมัติ");
  });

  it("says there are no projects, and shows the hub message when the hub fails", async () => {
    state.projects = [];
    await open(); await goTo("โปรเจกต์");
    expect(text(view.container)).toContain("ยังไม่มีโปรเจกต์");
    overrides.push(["GET", /\/v1\/projects$/, () => hubError(500, "hub_error", "hub ล่ม")]);
    await goTo("คลังไฟล์"); await goTo("โปรเจกต์");
    expect(view.container.querySelector(".notice.error")?.textContent).toBe("hub ล่ม");
  });
});

describe("FL-065 create a production project", () => {
  const form = () => byText(view.container, "form", "สร้างโปรเจกต์")!;
  const fields = () => [...form().querySelectorAll("input")];
  const create = () => byText(form(), "button", "สร้าง") as HTMLButtonElement;

  it("keeps the create button off until an id is typed, and the id field only accepts a-z, 0-9 and single dashes", async () => {
    await open(); await goTo("โปรเจกต์");
    expect(create().disabled).toBe(true);
    const id = fields()[0] as HTMLInputElement;
    expect(id.required).toBe(true);
    for (const bad of ["Bad_ID", "-x", "x-", "a--b", "a b"]) { await type(id, bad); expect(id.validity.patternMismatch, bad).toBe(true); }
    for (const good of ["pod-1", "a", "a-b-c9"]) { await type(id, good); expect(id.validity.patternMismatch, good).toBe(false); }
    expect(create().disabled).toBe(false);
  });

  it("sends id, name and client, then selects the new project, clears the form and reloads the list", async () => {
    await open(); await goTo("โปรเจกต์");
    const [id, name, client] = fields();
    await type(id, "pod-2"); await type(name, "Pod two"); await type(client, "Client B");
    await submit(form()); await flush();
    expect(posted("/v1/projects")[0].body).toEqual({ project_id: "pod-2", name: "Pod two", client: "Client B" });
    expect(fields().map((f) => (f as HTMLInputElement).value)).toEqual(["", "", ""]);
    expect(calls.filter((c) => c.method === "GET" && c.url.endsWith("/v1/projects")).length).toBe(2);
    expect(calls.at(-1)?.url).toBe("/api/production/v1/projects/pod-2");
  });

  it("uses the id as the name when no name is typed, and leaves the client out when it is empty", async () => {
    await open(); await goTo("โปรเจกต์");
    await type(fields()[0], "pod-3");
    await submit(form()); await flush();
    expect(posted("/v1/projects")[0].body).toEqual({ project_id: "pod-3", name: "pod-3" });
  });

  it("shows the hub message and keeps what was typed when the hub refuses", async () => {
    overrides.push(["POST", /\/v1\/projects$/, () => hubError(409, "exists", "มีโปรเจกต์นี้แล้ว")]);
    await open(); await goTo("โปรเจกต์");
    await type(fields()[0], "pod-1");
    await submit(form()); await flush();
    expect(form().querySelector(".notice.error")?.textContent).toBe("มีโปรเจกต์นี้แล้ว");
    expect((fields()[0] as HTMLInputElement).value).toBe("pod-1");
    expect(calls.some((c) => c.url.endsWith("/projects/pod-1"))).toBe(false);
  });
});

describe("FL-066 project detail and review", () => {
  const pick = async () => { await open(); await goTo("โปรเจกต์"); await click(byText(view.container, "button.row", "Demo one")); await flush(); };
  const panel = () => view.container.querySelector("aside .panel")!;

  it("reads the project and shows its files with review status, QA and the approved count", async () => {
    await pick();
    expect(calls.some((c) => c.method === "GET" && c.url === "/api/production/v1/projects/demo-1")).toBe(true);
    expect(text(panel())).toContain("Client A · 2 ไฟล์ · อนุมัติแล้ว 1");
    const rows = [...panel().querySelectorAll("li.row")];
    expect(rows[0].textContent).toContain("chart.svg");
    expect(rows[0].textContent).toContain("อนุมัติแล้ว");
    expect(rows[1].textContent).toContain("ร่าง");
    expect(rows[1].textContent).toContain("รอตรวจ QA");
  });

  it("offers only the allowed next review steps for each file", async () => {
    await pick();
    const buttons = (row: Element) => [...row.querySelectorAll("button")].map((b) => b.textContent);
    const rows = [...panel().querySelectorAll("li.row")];
    expect(buttons(rows[0])).toEqual(["ส่งมอบแล้ว", "ขอแก้ไข"]); // approved
    expect(buttons(rows[1])).toEqual(["รอตรวจ", "อนุมัติแล้ว"]); // draft
  });

  it("posts the review change, shows what changed and reloads the project", async () => {
    await pick();
    const before = calls.filter((c) => c.url.endsWith("/projects/demo-1")).length;
    await click(byText(panel().querySelectorAll("li.row")[1], "button", "รอตรวจ")); await flush();
    expect(posted("/projects/demo-1/review")[0].body).toEqual({ artifact_id: ID_B, status: "in_review" });
    expect(panel().querySelector(".notice.success")?.textContent).toBe("report.pdf: ร่าง → รอตรวจ");
    expect(calls.filter((c) => c.url.endsWith("/projects/demo-1") && c.method === "GET").length).toBe(before + 1);
  });

  it("shows the hub message when a review change is refused", async () => {
    overrides.push(["POST", /\/review$/, () => hubError(422, "bad_transition", "เปลี่ยนสถานะนี้ไม่ได้")]);
    await pick();
    await click(byText(panel().querySelectorAll("li.row")[1], "button", "รอตรวจ")); await flush();
    expect(panel().querySelector(".notice.error")?.textContent).toBe("เปลี่ยนสถานะนี้ไม่ได้");
  });

  it("shows the hub message when the project cannot be read", async () => {
    overrides.push(["GET", /\/projects\/demo-1$/, () => hubError(404, "not_found", "ไม่พบโปรเจกต์")]);
    await pick();
    expect(panel().querySelector(".notice.error")?.textContent).toBe("ไม่พบโปรเจกต์");
  });
});

describe("FL-072 package the delivery", () => {
  const pick = async () => { await open(); await goTo("โปรเจกต์"); await click(byText(view.container, "button.row", "Demo one")); await flush(); };
  const packButton = () => byText(view.container, "button", "สร้างแพ็กเกจส่งมอบ") as HTMLButtonElement;

  it("sends the package request and tells the owner the file count and path, with a reminder to check before sending", async () => {
    await pick();
    expect(packButton().disabled).toBe(false);
    await click(packButton()); await flush();
    expect(posted("/projects/demo-1/package")).toHaveLength(1);
    expect(posted("/projects/demo-1/package")[0].body).toEqual({});
    const notice = view.container.querySelector("aside .notice.success")!.textContent!;
    expect(notice).toContain("สร้างแพ็กเกจส่งมอบ 1 ไฟล์แล้วที่ deliveries/demo-1.zip");
    expect(notice).toContain("ส่งให้ลูกค้าด้วยตัวเองหลังตรวจอีกครั้ง");
  });

  it("keeps the button off while no file is approved", async () => {
    state.projectDetail = { project: PROJECT, artifacts: PROJECT_FILES.map((f) => ({ ...f, review_status: "draft" })) };
    await pick();
    expect(packButton().disabled).toBe(true);
    await click(packButton()); await flush();
    expect(posted("/package")).toHaveLength(0);
  });

  it("shows the hub message when the hub cannot package", async () => {
    overrides.push(["POST", /\/package$/, () => hubError(422, "workspace_error", "ไม่มีไฟล์ที่อนุมัติ")]);
    await pick();
    await click(packButton()); await flush();
    expect(view.container.querySelector("aside .notice.error")?.textContent).toBe("ไม่มีไฟล์ที่อนุมัติ");
    expect(view.container.querySelector("aside .notice.success")).toBeNull();
  });

  it("does not send anything to a customer: the only call is to the hub package route", async () => {
    await pick();
    await click(packButton()); await flush();
    expect(calls.filter((c) => c.method === "POST").map((c) => c.url)).toEqual(["/api/production/v1/projects/demo-1/package"]);
  });
});

describe("FL-073 production flows", () => {
  const pickFlow = async () => { await open(); await goTo("Flow"); await click(byText(view.container, "button.row", "flow-1")); await flush(); };
  const panel = () => view.container.querySelector("aside .panel")!;

  it("lists flows with status and finished steps", async () => {
    await open(); await goTo("Flow");
    const row = byText(view.container, "button.row", "flow-1")!;
    expect(row.textContent).toContain("รออนุมัติ");
    expect(row.textContent).toContain("1/2 ขั้น");
    expect(calls.some((c) => c.url === "/api/production/v1/flows")).toBe(true);
  });

  it("opens a flow, shows each step with its state and outputs, and the gate hint", async () => {
    await pickFlow();
    expect(calls.some((c) => c.url === "/api/production/v1/flows/flow-1")).toBe(true);
    const rows = [...panel().querySelectorAll("li.row")];
    expect(rows[0].textContent).toContain("make · chart-to-report");
    expect(rows[0].textContent).toContain("เสร็จแล้ว");
    expect(rows[0].querySelector("a")?.getAttribute("href")).toBe(`/api/production/v1/artifacts/${ID_B}/content`);
    expect(rows[1].textContent).toContain("check · จุดตรวจงาน");
    expect(rows[1].textContent).toContain("รออนุมัติ");
    expect(text(panel())).toContain("รออนุมัติไฟล์ในโปรเจกต์ก่อนไปขั้นถัดไป");
  });

  it("goes to the project review from a waiting gate", async () => {
    await pickFlow();
    await click(byText(panel(), "button", "ไปหน้าตรวจงาน")); await flush();
    expect(tab("โปรเจกต์")?.getAttribute("aria-selected")).toBe("true");
    expect(calls.some((c) => c.method === "GET" && c.url === "/api/production/v1/projects/demo-1")).toBe(true);
  });

  it("offers resume only for a pending, waiting or failed flow", async () => {
    const statuses: Array<[string, boolean]> = [["pending", true], ["waiting_approval", true], ["failed", true], ["running", false], ["completed", false]];
    for (const [status, resumable] of statuses) {
      state.flowDetail = { ...FLOW_DETAIL, status, steps: [{ step_id: "make", type: "send", handoff: "h", status }] };
      await pickFlow();
      expect(byText(panel(), "button", "รันต่อ") !== null, status).toBe(resumable);
      await view.unmount();
    }
    view = await mount(<div />);
  });

  it("resumes a flow, follows the job every 1.5 seconds and reloads when it ends", async () => {
    await pickFlow();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await click(byText(panel(), "button", "รันต่อ"));
    expect(posted("/flows/flow-1/resume")).toHaveLength(1);
    expect(calls.filter((c) => c.url.includes("/jobs/")).length).toBe(0);
    const flowReads = () => calls.filter((c) => c.method === "GET" && c.url === "/api/production/v1/flows/flow-1").length;
    const before = flowReads();
    await act(async () => { await vi.advanceTimersByTimeAsync(1499); });
    expect(calls.filter((c) => c.url.includes("/jobs/")).length).toBe(0);
    await act(async () => { await vi.advanceTimersByTimeAsync(2); });
    expect(calls.filter((c) => c.url.endsWith("/jobs/job-5")).length).toBe(1);
    expect(flowReads()).toBe(before + 1);
  });

  it("shows the job error when the resumed flow fails", async () => {
    overrides.push(["GET", /\/jobs\/job-5$/, () => json({ job_id: "job-5", kind: "flow", status: "failed", error: "step make failed", log: [], result: null, created_at: "", updated_at: "" })]);
    await pickFlow();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await click(byText(panel(), "button", "รันต่อ"));
    await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
    expect(panel().querySelector(".notice.error")?.textContent).toBe("step make failed");
  });

  it("refuses text that is not JSON before calling the hub", async () => {
    await open(); await goTo("Flow");
    const form = byText(view.container, "form", "เริ่ม flow ใหม่")!;
    const submitButton = byText(form, "button", "ตรวจและเริ่ม") as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);
    await type(form.querySelector("textarea"), "{not json");
    await submit(form); await flush();
    expect(form.querySelector(".notice.error")?.textContent).toContain("JSON ไม่ถูกต้อง");
    expect(posted("/v1/flows")).toHaveLength(0);
  });

  it("starts a flow from valid JSON, opens it and clears the box", async () => {
    await open(); await goTo("Flow");
    const form = byText(view.container, "form", "เริ่ม flow ใหม่")!;
    await type(form.querySelector("textarea"), JSON.stringify({ schema_version: "hub-flow.v1", flow_id: "flow-2" }));
    await submit(form); await flush();
    expect(posted("/v1/flows")[0].body).toEqual({ schema_version: "hub-flow.v1", flow_id: "flow-2" });
    expect(calls.some((c) => c.url === "/api/production/v1/flows/flow-2")).toBe(true);
    expect((form.querySelector("textarea") as HTMLTextAreaElement).value).toBe("");
  });

  it("shows the hub's English flow error in Thai", async () => {
    overrides.push(["POST", /\/v1\/flows$/, () => hubError(422, "invalid_flow", "schema_version must be hub-flow.v1")]);
    await open(); await goTo("Flow");
    const form = byText(view.container, "form", "เริ่ม flow ใหม่")!;
    await type(form.querySelector("textarea"), "{}");
    await submit(form); await flush();
    expect(form.querySelector(".notice.error")?.textContent).toBe('ต้องตั้ง schema_version เป็น "hub-flow.v1"');
  });

  it("shows the hub message when the flow list cannot be read", async () => {
    overrides.push(["GET", /\/v1\/flows$/, () => hubError(503, "service_auth_unavailable", "บริการนี้ยังไม่มี token")]);
    await open(); await goTo("Flow");
    expect(view.container.querySelector(".notice.error")?.textContent).toBe("บริการนี้ยังไม่มี token");
  });
});

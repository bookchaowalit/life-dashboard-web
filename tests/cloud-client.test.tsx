// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ActionPolicy, CloudUsageResponse, ProviderInventory } from "../modules/cloud/api";
import CloudClient from "../modules/cloud/client";
import { byText, check, click, flush, type Mounted, mount, text, type } from "./support/dom";

const provider = (id: string, extra: Partial<ProviderInventory> = {}): ProviderInventory => ({
  id, name: `Provider ${id}`, status: "healthy", summary: { resources: 4 }, ...extra,
});
const usage = (live: boolean, providers: ProviderInventory[]): CloudUsageResponse => ({
  schema_version: "cloud.v1", mode: live ? "live" : "offline", checked_at: "2026-01-02T03:04:00Z", read_only: true,
  inventory: {
    schema_version: "cloud.v1", mode: live ? "live" : "offline", providers,
    summary: { providers: providers.length, healthy: providers.length, configured: 0, not_configured: 0, errors: 0, resources: 8 },
  },
  usage: { status: "ok", resource_count: 8, r2_object_count: 1200 },
  summary: { account_records: 2, providers: providers.length, healthy_providers: providers.length, resource_count: 8, attention_count: 1 },
});
const POLICY: ActionPolicy = {
  schema_version: "cloud.v1", approval: { max_age_seconds: 600, required: true },
  providers: [{ id: "alpha", name: "Alpha", actions: { restart: { support: "supported" }, delete: { support: "manual" } } }],
};

type Seen = { url: string; method: string; auth: string | null };
let view: Mounted;
let seen: Seen[];
let usageAnswer: (live: boolean) => Response;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  seen = [];
  usageAnswer = (live) => json(usage(live, [provider("alpha"), provider("beta", { partial: true, next_action: "set a read-only key" })]));
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    seen.push({ url, method: String(init?.method ?? "GET"), auth: headers.Authorization ?? null });
    if (url.startsWith("/api/cloud/v1/cloud/usage")) return usageAnswer(url.endsWith("live=true"));
    if (url === "/api/cloud/v1/paas/actions") return json(POLICY);
    return json({ error: { code: "no_route" } }, 599);
  });
});
afterEach(async () => { await view?.unmount(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const usageCalls = () => seen.filter((call) => call.url.startsWith("/api/cloud/v1/cloud/usage")).map((call) => call.url);

describe("FL-058 cloud overview", () => {
  it("reads usage with live=false and the action policy when the page opens, then shows inventory and totals", async () => {
    view = await mount(<CloudClient />); await flush();
    expect(usageCalls()).toEqual(["/api/cloud/v1/cloud/usage?live=false"]);
    expect(seen.map((call) => call.url)).toContain("/api/cloud/v1/paas/actions");
    const page = text(view.container);
    expect(page).toContain("Provider alpha");
    expect(page).toContain("Provider beta");
    expect(page).toContain("CLOUD CONTROL SURFACE / offline");
    expect(page).toContain("approval สด 10 นาที");
    expect(page).toContain("alpha".length ? "restart:supported · delete:manual" : "");
    // 2 actions in the policy
    const strip = [...view.container.querySelectorAll(".metric-strip > div")].map((div) => [div.querySelector("span")!.textContent, div.querySelector("strong")!.textContent]);
    expect(strip).toEqual([["resources", "8"], ["providers", "2"], ["accounts", "2"], ["attention", "1"], ["actions", "2"]]);
  });

  it("marks a partial provider so its count is not read as a total", async () => {
    view = await mount(<CloudClient />); await flush();
    const cards = [...view.container.querySelectorAll("article.provider-card")];
    expect(cards[0].textContent).toContain("bounded");
    expect(cards[1].textContent).toContain("partial");
    expect(cards[1].textContent).toContain("อย่าใช้เป็นยอดรวมโดยไม่ตรวจ");
    expect(cards[1].textContent).toContain("ถัดไป · set a read-only key");
  });

  it("makes no write call from the browser", async () => {
    view = await mount(<CloudClient />); await flush();
    expect(seen.every((call) => call.method === "GET")).toBe(true);
  });

  it("links to the old dashboard at the configured origin, and falls back to localhost:3000", async () => {
    vi.stubEnv("NEXT_PUBLIC_DASHBOARD_ORIGIN", "https://old.example/");
    view = await mount(<CloudClient />); await flush();
    expect(byText(view.container, "a", "legacy decision board")?.getAttribute("href")).toBe("https://old.example/cloud");
    await view.unmount();
    vi.stubEnv("NEXT_PUBLIC_DASHBOARD_ORIGIN", "");
    view = await mount(<CloudClient />); await flush();
    expect(byText(view.container, "a", "legacy decision board")?.getAttribute("href")).toBe("http://localhost:3000/cloud");
  });

  it("shows an empty message when no provider is known", async () => {
    usageAnswer = (live) => json(usage(live, []));
    view = await mount(<CloudClient />); await flush();
    expect(text(view.container)).toContain("ยังไม่มี provider inventory");
    expect(view.container.querySelector(".inventory-error")).toBeNull();
  });

  it("shows the service code and a retry button when hosted answers 503 service_auth_unavailable, and the retry reads again", async () => {
    usageAnswer = () => json({ error: { code: "service_auth_unavailable", message: "บริการนี้ยังไม่มี token" } }, 503);
    view = await mount(<CloudClient />); await flush();
    const error = view.container.querySelector(".inventory-error")!;
    expect(error.textContent).toContain("Cloud API เชื่อมต่อไม่สำเร็จ");
    expect(error.textContent).toContain("service_auth_unavailable · บริการนี้ยังไม่มี token");
    expect(text(view.container)).not.toContain("ยังไม่มี provider inventory");
    usageAnswer = (live) => json(usage(live, [provider("alpha")]));
    await click(byText(error, "button", "ลองอีกครั้ง")); await flush();
    expect(view.container.querySelector(".inventory-error")).toBeNull();
    expect(text(view.container)).toContain("Provider alpha");
    expect(usageCalls()).toHaveLength(2);
  });

  it("falls back to a generic message when the answer has no error body", async () => {
    usageAnswer = () => new Response("<html>", { status: 502 });
    view = await mount(<CloudClient />); await flush();
    expect(view.container.querySelector(".inventory-error")?.textContent).toContain("cloud_api_error · Cloud API 502");
  });

  it("says the API cannot be read when the network fails", async () => {
    vi.stubGlobal("fetch", async () => { throw new TypeError("offline"); });
    view = await mount(<CloudClient />); await flush();
    expect(view.container.querySelector(".inventory-error")?.textContent).toContain("ไม่สามารถอ่าน Cloud API ได้");
  });
});

describe("FL-059 live read", () => {
  const refresh = () => byText(view.container, "button", "รีเฟรช");

  it("ticking live read alone does not reload; refresh then reads with live=true", async () => {
    view = await mount(<CloudClient />); await flush();
    await check(view.container.querySelector("#cloud-live"), true); await flush();
    expect(usageCalls()).toEqual(["/api/cloud/v1/cloud/usage?live=false"]);
    expect(text(view.container)).toContain("live read เปิดอยู่");
    await click(refresh()); await flush();
    expect(usageCalls()).toEqual(["/api/cloud/v1/cloud/usage?live=false", "/api/cloud/v1/cloud/usage?live=true"]);
    expect(text(view.container)).toContain("CLOUD CONTROL SURFACE / live");
    expect(text(view.container)).toContain("LIVE READ");
  });

  it("unticking and refreshing goes back to live=false", async () => {
    view = await mount(<CloudClient />); await flush();
    await check(view.container.querySelector("#cloud-live"), true);
    await click(refresh()); await flush();
    await check(view.container.querySelector("#cloud-live"), false);
    await click(refresh()); await flush();
    expect(usageCalls().at(-1)).toBe("/api/cloud/v1/cloud/usage?live=false");
    expect(text(view.container)).toContain("OFFLINE DEFAULT");
  });

  it("sends the typed token as a Bearer header on both calls, trimmed, and none when empty", async () => {
    const typed = "  demo-value ";
    view = await mount(<CloudClient />); await flush();
    expect(seen.every((call) => call.auth === null)).toBe(true);
    seen.length = 0;
    await type(view.container.querySelector("#cloud-token"), typed);
    await click(refresh()); await flush();
    expect(seen).toHaveLength(2);
    expect(seen.map((call) => call.auth)).toEqual(["Bearer demo-value", "Bearer demo-value"]);
  });

  it("keeps the refresh button disabled while reading", async () => {
    let release: (value: Response) => void = () => {};
    view = await mount(<CloudClient />); await flush();
    usageAnswer = () => new Response("");
    vi.stubGlobal("fetch", (url: string) => url.startsWith("/api/cloud/v1/paas") ? Promise.resolve(json(POLICY)) : new Promise<Response>((resolve) => { release = resolve; }));
    await click(refresh()); await flush();
    expect((refresh() as HTMLButtonElement).disabled).toBe(true);
    expect(text(view.container)).toContain("กำลังอ่าน bounded inventory");
    release(json(usage(true, [provider("alpha")]))); await flush();
    expect((refresh() as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows the failure of a live read with its code and message", async () => {
    view = await mount(<CloudClient />); await flush();
    await check(view.container.querySelector("#cloud-live"), true);
    usageAnswer = () => json({ error: { code: "provider_timeout", message: "provider ช้า" } }, 504);
    await click(refresh()); await flush();
    expect(view.container.querySelector(".inventory-error")?.textContent).toContain("provider_timeout · provider ช้า");
  });
});

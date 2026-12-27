// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AiUsageClient from "../modules/ai-usage/client";
import type { UsageOverview } from "../modules/ai-usage/api";
import { byText, click, type Mounted, mount, text } from "./support/dom";

// FL-056: the quota page fetches on open, every 60 s while visible, and on the refresh button;
// the countdown clock ticks every 15 s. Timers are fake, so no real waiting; every number is made up.
const START = Date.parse("2026-10-04T17:00:00Z");

const overview = (resetInMs: number): UsageOverview => {
  const reset = new Date(Date.now() + resetInMs).toISOString();
  return {
    schema_version: "solo-empire.ai-usage.v1", generated_at: new Date().toISOString(),
    summary: { connected: 1, monthly_fee_usd: 70, fees_complete: true },
    providers: [{
      id: "claude", name: "Claude", status: "ready", source: "claude_statusline", collected_at: new Date().toISOString(),
      plan: "Test plan", monthly_fee_usd: 45,
      windows: [{ id: "weekly", label: "รายสัปดาห์", used_percent: 35, remaining_percent: 65, resets_at: reset, window_minutes: 10080, status: "active" }],
      session: { estimated_cost_usd: 1.25, input_tokens: 120, output_tokens: 80 }, api_billed_cost_usd: null,
      alerts: [{ id: "a1", kind: "use_before_reset", window_id: "weekly", message: "ยังเหลือโควตา ใช้ก่อนรีเซ็ต", resets_at: reset, remaining_percent: 65 }],
      next_action: "monitor",
    }, {
      id: "codex", name: "Codex", status: "not_connected", source: "not_connected", collected_at: null, plan: null, monthly_fee_usd: 25,
      windows: [], session: { estimated_cost_usd: null, input_tokens: null, output_tokens: null }, api_billed_cost_usd: null, alerts: [],
      next_action: "connect_provider",
    }],
  };
};

let view: Mounted;
let calls: number;
let respond: (signal: AbortSignal | undefined) => Promise<Response>;
let visibility: "visible" | "hidden";

const advance = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  vi.useFakeTimers({ now: START, toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  calls = 0; visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  respond = () => json(overview(5 * 60_000 + 10_000));
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    expect(url).toBe("/api/ai-usage/v1/ai-usage");
    calls += 1;
    return respond(init?.signal ?? undefined);
  });
});
afterEach(async () => { await view?.unmount(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("FL-056 refresh AI quota", () => {
  it("reads the quota when the page opens and shows the cards and the reset countdown", async () => {
    view = await mount(<AiUsageClient />); await advance(0);
    expect(calls).toBe(1);
    const page = text(view.container);
    expect(page).toContain("Claude");
    expect(page).toContain("Codex");
    expect(page).toContain("อีก 6 นาที");
    expect(page).toContain("ใช้ Claude ก่อนรีเซ็ต");
  });

  it("fetches again every 60 seconds while the page is visible", async () => {
    view = await mount(<AiUsageClient />); await advance(0);
    await advance(59_000); expect(calls).toBe(1);
    await advance(1_000); expect(calls).toBe(2);
    await advance(60_000); expect(calls).toBe(3);
  });

  it("does not fetch or move the clock while the page is hidden, and fetches at once when it shows again", async () => {
    view = await mount(<AiUsageClient />); await advance(0);
    expect(text(view.container)).toContain("อีก 6 นาที");
    visibility = "hidden";
    await advance(180_000);
    expect(calls).toBe(1);
    // Three minutes passed, but the countdown stood still: the clock does not run while hidden.
    expect(text(view.container)).toContain("อีก 6 นาที");
    expect(text(view.container)).not.toContain("ผ่านเวลารีเซ็ตแล้ว");
    visibility = "visible";
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); }); await advance(0);
    expect(calls).toBe(2);
  });

  it("moves the countdown clock every 15 seconds without fetching", async () => {
    view = await mount(<AiUsageClient />); await advance(0);
    expect(text(view.container)).toContain("อีก 6 นาที"); // 5 min 10 s left
    await advance(14_000);
    expect(text(view.container)).toContain("อีก 6 นาที"); // the clock has not ticked yet
    await advance(1_000); // 15 s in: 4 min 55 s left
    expect(calls).toBe(1);
    expect(text(view.container)).toContain("อีก 5 นาที");
    expect(text(view.container)).not.toContain("อีก 6 นาที");
  });

  it("fetches when the refresh button is pressed and shows that it is updating", async () => {
    let release: (value: Response) => void = () => {};
    view = await mount(<AiUsageClient />); await advance(0);
    respond = () => new Promise<Response>((resolve) => { release = resolve; });
    const button = () => view.container.querySelector("button.refresh-button") as HTMLButtonElement;
    expect(button().disabled).toBe(false);
    await click(button()); await advance(0);
    expect(calls).toBe(2);
    expect(button().disabled).toBe(true);
    expect(button().textContent).toContain("กำลังอัปเดต");
    await act(async () => { release(new Response(JSON.stringify(overview(3_600_000)))); }); await advance(0);
    expect(button().disabled).toBe(false);
    expect(text(view.container)).toContain("อีก 1 ชม.");
  });

  it("keeps the last numbers and shows a retry button when the refresh fails", async () => {
    view = await mount(<AiUsageClient />); await advance(0);
    respond = () => json({}, 500);
    await advance(60_000);
    const alert = view.container.querySelector("[role=alert]")!;
    expect(alert.textContent).toContain("อัปเดตข้อมูลไม่ได้");
    expect(alert.textContent).toContain("แสดงข้อมูลครั้งล่าสุดไว้ให้ตรวจเท่านั้น");
    expect(text(view.container)).toContain("Claude");
    expect(byText(alert, "button", "ลองอีกครั้ง")).not.toBeNull();
    // The retry works once the service is back.
    respond = () => json(overview(5 * 60_000 + 10_000));
    await click(byText(alert, "button", "ลองอีกครั้ง")); await advance(0);
    expect(view.container.querySelector("[role=alert]")).toBeNull();
  });

  it("sends the owner to login when the session has ended (401)", async () => {
    respond = () => json({}, 401);
    view = await mount(<AiUsageClient />); await advance(0);
    const alert = view.container.querySelector("[role=alert]")!;
    expect(alert.textContent).toContain("เซสชันหมดอายุ");
    expect(alert.querySelector("a")?.getAttribute("href")).toBe("/login");
  });

  it("refuses an incomplete answer instead of showing it as free quota", async () => {
    respond = () => json({ ...overview(60_000), providers: [] });
    view = await mount(<AiUsageClient />); await advance(0);
    expect(view.container.querySelector("[role=alert]")?.textContent).toContain("ข้อมูลโควตาไม่สมบูรณ์");
    expect(text(view.container)).not.toContain("ใช้ Claude ก่อนรีเซ็ต");
  });

  it("gives up after 12 seconds and says the read took too long", async () => {
    respond = (signal) => new Promise<Response>((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    });
    view = await mount(<AiUsageClient />); await advance(0);
    expect(view.container.querySelector("[role=alert]")).toBeNull();
    await advance(12_000);
    expect(view.container.querySelector("[role=alert]")?.textContent).toContain("อ่านข้อมูลนานเกินไป");
  });

  it("stops fetching after the page is closed", async () => {
    view = await mount(<AiUsageClient />); await advance(0);
    await view.unmount();
    await advance(180_000);
    expect(calls).toBe(1);
    view = await mount(<div />);
  });
});

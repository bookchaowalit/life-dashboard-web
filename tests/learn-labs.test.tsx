// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CONTENT } from "../modules/learn/catalog";
import ChapterRuntime from "../modules/learn/chapter-runtime";
import { HTML } from "../modules/learn/pages";
import { byText, check, click, flush, type Mounted, mount, text, type } from "./support/dom";

// The chapter pages run their diagrams and labs in the browser with Web Crypto. Here the real chapter
// markup is rendered in jsdom and the real runtime is driven by clicks, so what the owner sees is checked.
// FL-040 sequence diagrams, FL-042 JWT, FL-043 ABAC, FL-044 ReBAC (chapter 00), FL-045 HMAC, FL-046 signature (chapter 12).
let view: Mounted;
let reduced = true;

const chapter = async (slug: string) => {
  view = await mount(<ChapterRuntime html={HTML[slug]} slug={slug} flows={CONTENT[slug].flows} quiz={CONTENT[slug].quiz} saved={{}} savedAt={null} />);
  // Ready when the key of the first lab on the page has been made (or has failed) and the first request is signed.
  const ready = slug === "00-auth-architecture"
    ? () => /^ES256|Web Crypto/.test($("jAlg")?.textContent ?? "")
    : () => /MAC = /.test($("hBase")?.textContent ?? "") && !/^กำลัง/.test($("sKeys")?.textContent ?? "กำลัง");
  await waitFor("", ready);
};
const $ = (id: string) => view.container.querySelector(`#${id}`) as HTMLElement;
const verdict = (id: string) => $(id).textContent ?? "";
/** What the labs write their answers into. Other parts of a page (a TOTP clock) change on their own. */
const outputs = () => ["jToken", "jVerdict", "hBase", "hWire", "hVerdict", "sSigOut", "sVerdict"]
  .map((id) => $(id)?.innerHTML ?? "").join("\n");
/** Waits for the result of an action that ends in Web Crypto: a lab's output must change and be quiet for 30 ms,
 * or `until` must hold. There is no fixed number of turns; it fails with a message after 8 seconds. */
const waitFor = async (before: string, until?: () => boolean) => {
  const deadline = Date.now() + 8000;
  let last = "";
  let since = 0;
  for (;;) {
    await flush(1);
    const now = outputs();
    if (until) {
      if (until()) return;
    } else if (now !== before) {
      if (now !== last) { last = now; since = Date.now(); } else if (Date.now() - since >= 30) return;
    }
    if (Date.now() > deadline) throw new Error("the lab showed no result within 8 seconds");
  }
};
/** Clicks, then waits for the visible result. `sync` is for answers that need no crypto and may look the same as before. */
const press = async (node: Element | null, options: { until?: () => boolean; sync?: boolean } = {}) => {
  const before = outputs();
  await click(node);
  if (options.sync) { await flush(1); return; }
  await waitFor(before, options.until);
};

beforeEach(() => {
  localStorage.clear();
  reduced = true;
  vi.stubGlobal("matchMedia", () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("fetch", async () => new Response("{}"));
});
afterEach(async () => { await view?.unmount(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("FL-040 play a sequence diagram", () => {
  const trace = () => view.container.querySelector(".trace") as HTMLElement;
  const counter = () => trace().querySelector('[data-a="ctr"]')!.textContent;
  const button = (a: string) => trace().querySelector(`[data-a="${a}"]`) as HTMLButtonElement;
  const stepTitle = () => trace().querySelector(".detail .dt")!.textContent;
  const total = () => trace().querySelectorAll("g.row").length;

  it("starts at step 1 with 'previous' off and the step shown", async () => {
    await chapter("00-auth-architecture");
    expect(view.container.querySelectorAll(".trace").length).toBeGreaterThan(5);
    expect(counter()).toBe(`1 / ${total()}`);
    expect(button("prev").disabled).toBe(true);
    expect(button("next").disabled).toBe(false);
    expect(stepTitle()).toContain("ขั้น 1");
    expect(trace().querySelectorAll("g.row.on")).toHaveLength(1);
  });

  it("moves with next and previous, marks the steps passed, and turns the buttons off at both ends", async () => {
    await chapter("00-auth-architecture");
    await click(button("next")); await click(button("next"));
    expect(counter()).toBe(`3 / ${total()}`);
    expect(trace().querySelectorAll("g.row.past")).toHaveLength(2);
    expect(trace().querySelector("g.row.on .num")?.textContent).toBe("03");
    await click(button("prev"));
    expect(counter()).toBe(`2 / ${total()}`);
    for (let i = 0; i < total(); i++) await click(button("next"));
    expect(counter()).toBe(`${total()} / ${total()}`);
    expect(button("next").disabled).toBe(true);
    expect(button("prev").disabled).toBe(false);
  });

  it("jumps to a step when its row is clicked or Enter or Space is pressed on it", async () => {
    await chapter("00-auth-architecture");
    const rows = [...trace().querySelectorAll("g.row")];
    await click(rows[3]);
    expect(counter()).toBe(`4 / ${total()}`);
    await act(async () => { rows[5].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(counter()).toBe(`6 / ${total()}`);
    await act(async () => { rows[1].dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true })); });
    expect(counter()).toBe(`2 / ${total()}`);
    await act(async () => { rows[4].dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true })); });
    expect(counter()).toBe(`2 / ${total()}`);
  });

  it("plays by itself every 2600 ms, shows 'stop' while playing, and stops at the last step", async () => {
    await chapter("00-auth-architecture");
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    await click(button("play"));
    expect(button("play").textContent).toBe("หยุด");
    await act(async () => { await vi.advanceTimersByTimeAsync(2599); });
    expect(counter()).toBe(`1 / ${total()}`);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(counter()).toBe(`2 / ${total()}`);
    await act(async () => { await vi.advanceTimersByTimeAsync(2600 * total()); });
    expect(counter()).toBe(`${total()} / ${total()}`);
    expect(button("play").textContent).toBe("เล่นอัตโนมัติ");
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(counter()).toBe(`${total()} / ${total()}`);
  });

  it("pauses when 'stop' is pressed or the owner steps by hand, and plays again from the start after the end", async () => {
    await chapter("00-auth-architecture");
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    await click(button("play"));
    await act(async () => { await vi.advanceTimersByTimeAsync(2600); });
    await click(button("play"));
    expect(button("play").textContent).toBe("เล่นอัตโนมัติ");
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(counter()).toBe(`2 / ${total()}`);
    await click(button("play"));
    await click(button("next"));
    expect(button("play").textContent).toBe("เล่นอัตโนมัติ");
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(counter()).toBe(`3 / ${total()}`);
    for (let i = 0; i < total(); i++) await click(button("next"));
    await click(button("play"));
    expect(counter()).toBe(`1 / ${total()}`);
  });

  it("stops the clock when the chapter is closed", async () => {
    await chapter("00-auth-architecture");
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    await click(button("play"));
    const node = trace();
    await view.unmount();
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(node.querySelector('[data-a="ctr"]')?.textContent).toBe(`1 / ${node.querySelectorAll("g.row").length}`);
    view = await mount(<div />);
  });
});

describe("FL-042 JWT lab", () => {
  const sign = async (options: { sync?: boolean } = {}) => press($("jSign"), options);
  const send = async (mode: string, options: { sync?: boolean } = {}) => press(view.container.querySelector(`[data-jv="${mode}"]`), options);

  it("makes a key, fills a payload with the made-up claims, and shows the algorithm", async () => {
    await chapter("00-auth-architecture");
    expect($("jAlg").textContent).toBe("ES256 · kid=k1");
    const payload = JSON.parse(($("jPayload") as HTMLTextAreaElement).value);
    expect(payload).toMatchObject({ sub: "user_001", iss: "https://auth.example.com", aud: "erp-api", scope: "invoice:read" });
    expect(payload.exp - payload.iat).toBe(900);
    expect(verdict("jVerdict")).toContain("รอ token");
  });

  it("waits for the lab's own answer, not for another change on the page", async () => {
    await chapter("00-auth-architecture");
    const real = crypto.subtle.sign.bind(crypto.subtle);
    const slow = vi.spyOn(crypto.subtle, "sign").mockImplementation(async (...args) => {
      await new Promise((done) => setTimeout(done, 200));
      return real(...args);
    });
    setTimeout(() => view.container.append("tick"), 10); // the TOTP clock does this once a second
    await sign();
    slow.mockRestore();
    expect(verdict("jVerdict")).toContain("มี token แล้ว");
  });

  it("asks for a signature first when a send button is pressed with no token", async () => {
    await chapter("00-auth-architecture");
    await send("ok");
    expect(verdict("jVerdict")).toContain("ยังไม่มี token");
    expect($("jVerdict").className).toBe("verdict bad");
  });

  it("signs the payload into three parts and shows the header and the readable payload", async () => {
    await chapter("00-auth-architecture");
    await sign();
    expect($("jToken").querySelectorAll("span.jh, span.jp, span.js")).toHaveLength(3);
    expect($("jToken").textContent).toContain('"alg":"ES256"');
    expect($("jToken").textContent).toContain("payload อ่านได้ทุกคน");
    expect(verdict("jVerdict")).toContain("มี token แล้ว");
  });

  it("accepts the token as sent", async () => {
    await chapter("00-auth-architecture");
    await sign(); await send("ok");
    expect($("jVerdict").className).toBe("verdict ok");
    expect(verdict("jVerdict")).toContain("ผ่าน: ส่งตามปกติ");
    expect(verdict("jVerdict")).toContain("200 OK  principal=user_001 tenant=company_001");
    expect($("jVerdict").querySelectorAll("li.p").length).toBeGreaterThanOrEqual(6);
  });

  it.each([
    ["tamper", "signature", "ลายเซ็นไม่ตรงกับ header.payload"],
    ["none", "alg", "ไม่อยู่ใน allowlist [ES256]"],
    ["aud", "aud", "aud = crm-api ไม่มี erp-api"],
    ["exp", "expired", "exp ผ่านไปแล้ว"],
  ])("rejects the %s attack with 401 invalid_token (%s)", async (mode, code, reason) => {
    await chapter("00-auth-architecture");
    await sign(); await send(mode);
    expect($("jVerdict").className).toBe("verdict bad");
    expect(verdict("jVerdict")).toContain("ถูกปฏิเสธ");
    expect(verdict("jVerdict")).toContain(reason);
    expect(verdict("jVerdict")).toContain(`401 invalid_token (${code})`);
  });

  it("keeps a good signature while the payload changes: a signed token for another audience is refused only for its audience", async () => {
    await chapter("00-auth-architecture");
    await sign(); await send("aud");
    expect(verdict("jVerdict")).toContain("ลายเซ็นถูกต้อง"); // the signature step passed, the audience step failed
    expect(verdict("jVerdict")).toContain("ตก");
  });

  it("answers 403 when the edited payload lacks the invoice:read scope, and 401 when sub or tenant is missing", async () => {
    await chapter("00-auth-architecture");
    const payload = JSON.parse(($("jPayload") as HTMLTextAreaElement).value);
    await type($("jPayload"), JSON.stringify({ ...payload, scope: "invoice:write" }));
    await sign(); await send("ok");
    expect(verdict("jVerdict")).toContain("403 insufficient_scope");
    await type($("jPayload"), JSON.stringify({ ...payload, tenant_id: undefined }));
    await sign(); await send("ok");
    expect(verdict("jVerdict")).toContain("401 invalid_token (claims)");
  });

  it("refuses a token that is not valid yet (nbf in the future)", async () => {
    await chapter("00-auth-architecture");
    const payload = JSON.parse(($("jPayload") as HTMLTextAreaElement).value);
    await type($("jPayload"), JSON.stringify({ ...payload, nbf: payload.iat + 3600 }));
    await sign(); await send("ok");
    expect(verdict("jVerdict")).toContain("401 invalid_token (nbf)");
  });

  it("does not sign a payload that is not a JSON object", async () => {
    await chapter("00-auth-architecture");
    for (const bad of ["{oops", "[1,2]", "42", "null"]) {
      await type($("jPayload"), bad);
      await sign({ sync: true });
      expect($("jToken").textContent, bad).toBe("Payload ต้องเป็น JSON object");
    }
    await send("ok");
    expect(verdict("jVerdict")).toContain("ยังไม่มี token");
  });

  it("makes no network call: it all runs in the browser", async () => {
    const fetcher = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetcher);
    await chapter("00-auth-architecture");
    await sign(); await send("ok"); await send("tamper");
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("FL-043 ABAC lab", () => {
  const radio = (value: string) => view.container.querySelector(`input[name="aRole"][value="${value}"]`) as HTMLInputElement;

  it("allows a Manager in the same tenant, under the limit, on a PO someone else made", async () => {
    await chapter("00-auth-architecture");
    expect($("aVerdict").className).toBe("verdict ok");
    expect(verdict("aVerdict")).toContain("ALLOW: ผ่านเงื่อนไขทั้งหมด");
    expect($("aVerdict").querySelectorAll("li.p")).toHaveLength(4);
    expect($("aAmtV").textContent).toBe("฿50,000");
  });

  it("denies a Staff user", async () => {
    await chapter("00-auth-architecture");
    await click(radio("Staff"));
    expect($("aVerdict").className).toBe("verdict bad");
    expect(verdict("aVerdict")).toContain("DENY: ต้องเป็น Manager");
  });

  it("allows exactly 100,000 and denies anything above it, showing the amount", async () => {
    await chapter("00-auth-architecture");
    await type($("aAmt"), "100000");
    expect($("aAmtV").textContent).toBe("฿100,000");
    expect(verdict("aVerdict")).toContain("ALLOW");
    await type($("aAmt"), "105000");
    expect($("aAmtV").textContent).toBe("฿105,000");
    expect(verdict("aVerdict")).toContain("DENY: เกินวงเงิน ฿100,000");
  });

  it("denies across tenants and for the user's own PO (separation of duties)", async () => {
    await chapter("00-auth-architecture");
    await check($("aTenant"), false);
    expect(verdict("aVerdict")).toContain("DENY: ข้ามบริษัทไม่ได้");
    await check($("aTenant"), true);
    await check($("aOwn"), true);
    expect(verdict("aVerdict")).toContain("DENY: อนุมัติของตัวเองไม่ได้ (separation of duties)");
  });

  it("lists every broken rule at once, marks each rule pass or fail, and recovers when fixed", async () => {
    await chapter("00-auth-architecture");
    await click(radio("Staff")); await type($("aAmt"), "200000"); await check($("aTenant"), false); await check($("aOwn"), true);
    expect(verdict("aVerdict")).toContain("DENY: ต้องเป็น Manager · เกินวงเงิน ฿100,000 · ข้ามบริษัทไม่ได้ · อนุมัติของตัวเองไม่ได้ (separation of duties)");
    expect($("aVerdict").querySelectorAll("li.f")).toHaveLength(4);
    await click(radio("Manager")); await type($("aAmt"), "5000"); await check($("aTenant"), true); await check($("aOwn"), false);
    expect(verdict("aVerdict")).toContain("ALLOW");
    expect($("aVerdict").querySelectorAll("li.f")).toHaveLength(0);
  });
});

describe("FL-044 ReBAC lab", () => {
  const ask = async (user: string, object: string) => { await type($("rUser"), user); await type($("rObj"), object); };
  const tuple = (needle: string) => [...view.container.querySelectorAll("#rTuples label")].find((l) => l.textContent?.includes(needle))!.querySelector("input") as HTMLInputElement;

  it("lists the six relationship tuples, all on, and answers the first question", async () => {
    await chapter("00-auth-architecture");
    expect([...view.container.querySelectorAll("#rTuples label")].map((l) => l.textContent?.trim())).toEqual([
      "project:A#owner@user:book", "project:B#viewer@user:book", "project:B#owner@user:ann",
      "document:D1#parent@project:A", "document:D2#parent@project:B", "document:D2#viewer@user:ann",
    ]);
    expect([...view.container.querySelectorAll("#rTuples input")].every((i) => (i as HTMLInputElement).checked)).toBe(true);
    expect(verdict("rVerdict")).toContain("ALLOW: user:book เป็น viewer ของ document:D1");
  });

  it("follows the parent to the project and counts an owner as a viewer", async () => {
    await chapter("00-auth-architecture");
    const steps = [...$("rVerdict").querySelectorAll("li")].map((li) => li.textContent);
    expect(steps).toHaveLength(2);
    expect(steps[0]).toContain("document:D1#parent@project:A  → ตรวจ project:A.viewer");
    expect(steps[1]).toContain("project:A#owner@user:book  (owner นับเป็น viewer)");
  });

  it("denies a user with no path to the object", async () => {
    await chapter("00-auth-architecture");
    await ask("user:ann", "document:D1");
    expect(verdict("rVerdict")).toContain("DENY: ไม่พบเส้นทางจาก user:ann ไป document:D1");
    expect($("rVerdict").className).toBe("verdict bad");
    await ask("user:ann", "project:A");
    expect(verdict("rVerdict")).toContain("DENY");
  });

  it("allows through a direct viewer tuple, and through a viewer of the parent project", async () => {
    await chapter("00-auth-architecture");
    await ask("user:ann", "document:D2");
    expect(verdict("rVerdict")).toContain("ALLOW");
    expect(verdict("rVerdict")).toContain("document:D2#viewer@user:ann");
    await ask("user:book", "document:D2");
    expect(verdict("rVerdict")).toContain("ALLOW");
    expect(verdict("rVerdict")).toContain("project:B#viewer@user:book");
  });

  it("removes access when the relationship that gave it is switched off, and gives it back when it is switched on", async () => {
    await chapter("00-auth-architecture");
    await check(tuple("document:D1#parent@project:A"), false);
    expect(verdict("rVerdict")).toContain("DENY: ไม่พบเส้นทางจาก user:book ไป document:D1");
    await check(tuple("document:D1#parent@project:A"), true);
    expect(verdict("rVerdict")).toContain("ALLOW");
    await ask("user:book", "document:D2");
    await check(tuple("project:B#viewer@user:book"), false);
    expect(verdict("rVerdict")).toContain("DENY");
    await ask("user:ann", "document:D2");
    await check(tuple("document:D2#viewer@user:ann"), false);
    expect(verdict("rVerdict")).toContain("ALLOW"); // ann still owns project B, the parent of D2
    await check(tuple("project:B#owner@user:ann"), false);
    expect(verdict("rVerdict")).toContain("DENY");
  });
});

describe("FL-045 HMAC request signing lab", () => {
  const scenario = async (sc: string, options: { until?: () => boolean; sync?: boolean } = {}) => press(view.container.querySelector(`[data-sc="${sc}"]`), options);
  const sign = async (options: { sync?: boolean } = {}) => press($("hSign"), options);

  it("signs a request when the lab opens, without putting the secret on the wire", async () => {
    await chapter("12-machine-identity");
    expect($("hBase").textContent).toContain("MAC = HMAC-SHA256(secret, base)");
    expect($("hBase").textContent).toContain("POST\n/v1/journal-entries\n");
    expect($("hWire").textContent).toContain("X-Signature: ");
    expect($("hWire").textContent).toContain("ไม่มี secret อยู่ใน request");
    expect($("hWire").textContent).not.toContain("demo-billing-shared-secret");
    expect(verdict("hVerdict")).toContain("Request พร้อมส่ง");
  });

  it("accepts the request as sent", async () => {
    await chapter("12-machine-identity");
    await scenario("normal");
    expect($("hVerdict").className).toBe("verdict ok");
    expect(verdict("hVerdict")).toContain("ผ่าน (ส่งตามปกติ)");
    expect(verdict("hVerdict")).toContain("HTTP/1.1 201 Created");
    expect(verdict("hVerdict")).toContain('"amount":1500');
  });

  it("rejects a request whose amount was changed on the way (invalid_signature)", async () => {
    await chapter("12-machine-identity");
    await scenario("tamper");
    expect($("hVerdict").className).toBe("verdict bad");
    expect(verdict("hVerdict")).toContain("ถูกปฏิเสธ (แก้ amount ระหว่างทาง)");
    expect(verdict("hVerdict")).toContain("HTTP/1.1 401 Unauthorized  (invalid_signature)");
    expect(verdict("hVerdict")).toContain("ไม่บันทึก nonce");
  });

  it("rejects the same request sent twice (replayed_request), even when 'replay' is the first thing pressed", async () => {
    await chapter("12-machine-identity");
    await scenario("replay", { until: () => verdict("hVerdict").includes("replayed_request") });
    expect(verdict("hVerdict")).toContain("ถูกปฏิเสธ (replay): nonce นี้เคยใช้แล้ว");
    expect(verdict("hVerdict")).toContain("replayed_request");
    await scenario("normal");
    expect(verdict("hVerdict")).toContain("replayed_request");
  });

  it("rejects a request that arrives 10 minutes late (request_expired) and skips the later checks", async () => {
    await chapter("12-machine-identity");
    await scenario("late");
    expect(verdict("hVerdict")).toContain("เวลาคลาด 600 วินาที เกิน ±300");
    expect(verdict("hVerdict")).toContain("HTTP/1.1 401 Unauthorized  (request_expired)");
    expect($("hVerdict").querySelectorAll("li.s").length).toBeGreaterThanOrEqual(3);
  });

  it("a new request gets a new nonce, so it passes again after a replay was refused", async () => {
    await chapter("12-machine-identity");
    await scenario("normal");
    await scenario("normal");
    expect(verdict("hVerdict")).toContain("replayed_request");
    await sign();
    await scenario("normal");
    expect($("hVerdict").className).toBe("verdict ok");
  });

  it("rejects a request signed with a different secret, and refuses to sign with an empty secret", async () => {
    await chapter("12-machine-identity");
    await type($("hSecret"), "some-other-secret");
    await sign();
    await scenario("normal");
    expect(verdict("hVerdict")).toContain("invalid_signature");
    await type($("hSecret"), "");
    await sign();
    expect(verdict("hVerdict")).toContain("ยังเซ็นไม่ได้");
    expect($("hBase").textContent).toContain("ใส่ Shared Secret ก่อน");
    await scenario("normal", { sync: true });
    expect(verdict("hVerdict")).not.toContain("ผ่าน (ส่งตามปกติ)");
  });

  it("tampering with a body that is not JSON still fails the signature", async () => {
    await chapter("12-machine-identity");
    await type($("hBody"), "not json at all");
    await sign();
    await scenario("tamper");
    expect(verdict("hVerdict")).toContain("invalid_signature");
  });

  it("makes no network call", async () => {
    const fetcher = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetcher);
    await chapter("12-machine-identity");
    await scenario("normal"); await scenario("tamper");
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("FL-046 digital signature lab", () => {
  const sign = async () => press($("sSign"));
  const verify = async (mode: string, options: { sync?: boolean } = {}) => press(view.container.querySelector(`[data-sv="${mode}"]`), options);

  it("makes a key pair and names the algorithm", async () => {
    await chapter("12-machine-identity");
    expect($("sAlg").textContent).toBe("Ed25519");
    expect($("sKeys").textContent).toContain("non-extractable");
    expect($("sKeys").textContent).toContain("KEY001");
  });

  it("asks to sign first when a check is pressed before signing", async () => {
    await chapter("12-machine-identity");
    await verify("ok");
    expect(verdict("sVerdict")).toContain("ยังไม่ได้เซ็น");
    expect($("sVerdict").className).toBe("verdict bad");
  });

  it("signs the message (a 64-byte signature) and accepts it unchanged", async () => {
    await chapter("12-machine-identity");
    await sign();
    expect($("sSigOut").textContent).toContain("X-Signature: ");
    expect($("sSigOut").textContent).toContain("(64 bytes)");
    expect(verdict("sVerdict")).toContain("เซ็นแล้ว");
    await verify("ok");
    expect($("sVerdict").className).toBe("verdict ok");
    expect(verdict("sVerdict")).toContain("ลายเซ็นถูกต้อง: มาจาก Billing และข้อความไม่ถูกแก้");
    expect(verdict("sVerdict")).toContain("= true");
  });

  it("rejects a message changed after signing", async () => {
    await chapter("12-machine-identity");
    await sign(); await verify("tamper");
    expect($("sVerdict").className).toBe("verdict bad");
    expect(verdict("sVerdict")).toContain("ข้อความไม่ตรงกับที่เซ็น");
    expect(verdict("sVerdict")).toContain("HTTP/1.1 401 Unauthorized  (invalid_signature)");
    expect(verdict("sVerdict")).toContain("= false");
  });

  it("rejects an attacker who signs with their own key", async () => {
    await chapter("12-machine-identity");
    await sign(); await verify("forge");
    expect(verdict("sVerdict")).toContain("ลายเซ็นไม่ได้มาจาก private key ของ Billing");
    expect(verdict("sVerdict")).toContain("amount เป็น 99999");
  });

  it("checks the message that was signed, not the one in the box, and signs again after an edit", async () => {
    await chapter("12-machine-identity");
    await sign();
    await type($("sMsg"), "a different message");
    await verify("ok");
    expect($("sVerdict").className).toBe("verdict ok"); // still the signed text
    await sign(); await verify("tamper");
    expect(verdict("sVerdict")).toContain("ข้อความไม่ตรงกับที่เซ็น"); // no amount in the text: a space is added so it still differs
  });

  it("falls back to ECDSA P-256 when the browser has no Ed25519", async () => {
    const real = crypto.subtle.generateKey.bind(crypto.subtle);
    vi.spyOn(crypto.subtle, "generateKey").mockImplementation(((algorithm: { name: string }, ...rest: unknown[]) =>
      algorithm.name === "Ed25519" ? Promise.reject(new Error("unsupported")) : (real as (...a: unknown[]) => Promise<CryptoKeyPair>)(algorithm, ...rest)) as typeof crypto.subtle.generateKey);
    await chapter("12-machine-identity");
    expect($("sAlg").textContent).toBe("ECDSA P-256 (เบราว์เซอร์นี้ไม่มี Ed25519)");
    await sign(); await verify("ok");
    expect($("sVerdict").className).toBe("verdict ok");
    await verify("tamper");
    expect($("sVerdict").className).toBe("verdict bad");
    vi.restoreAllMocks();
  });

  it("says Web Crypto cannot be used when no key can be made at all", async () => {
    vi.spyOn(crypto.subtle, "generateKey").mockRejectedValue(new Error("none"));
    await chapter("12-machine-identity");
    expect($("sKeys").textContent).toBe("เบราว์เซอร์นี้ใช้ Web Crypto ไม่ได้");
    vi.restoreAllMocks();
  });
});

describe("chapter pages mount their labs only where the markup has them", () => {
  it("chapter 12 has no JWT, ABAC or ReBAC lab and chapter 00 has no HMAC or signature lab", async () => {
    await chapter("12-machine-identity");
    expect(["jwtLab", "abacLab", "rebacLab"].map((id) => !!$(id))).toEqual([false, false, false]);
    await view.unmount();
    await chapter("00-auth-architecture");
    expect(["hmacLab", "sigLab"].map((id) => !!$(id))).toEqual([false, false]);
    expect(text(view.container)).toContain("JWT");
    expect(byText(view.container, "h3", "JWT")).not.toBeNull();
  });
});

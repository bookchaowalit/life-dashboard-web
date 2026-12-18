/** Base32 (RFC 4648) to bytes. */
export const b32 = (s) => {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const ch of clean) bits += A.indexOf(ch).toString(2).padStart(5, "0");
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return new Uint8Array(out);
};
/** RFC 6238 TOTP code (HMAC-SHA1, 6 digits) for a counter, with the intermediate values. */
export async function totp(secret, counter) {
  const key = await crypto.subtle.importKey("raw", b32(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const msg = new Uint8Array(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) { msg[i] = c & 0xff; c = Math.floor(c / 256); }
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const off = mac[19] & 0x0f;
  const bin = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return { code: String(bin % 1e6).padStart(6, "0"), mac, off, bin, msg };
}

/* Chapter 00 labs: TOTP, JWT, ABAC, ReBAC. Each runs only when its markup is on the page.
 * @returns {() => void} cleanup */
export function initLabs() {
  const cleanups = [];
  let alive = true;
  cleanups.push(() => { alive = false; });
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const te = new TextEncoder();
  function verdict(node, ok, head, steps, extra) {
    node.className = "verdict " + (ok ? "ok" : "bad");
    node.innerHTML = `<div class="vh">${esc(head)}</div><ol class="vsteps">${steps
      .map((s) => `<li class="${s[0]}"><span class="mark">${s[0] === "p" ? "ผ่าน" : s[0] === "f" ? "ตก" : "ข้าม"}</span>${esc(s[1])}</li>`)
      .join("")}</ol>${extra ? `<div class="out">${esc(extra)}</div>` : ""}`;
  }

  /* ---------- TOTP (RFC 6238, HMAC-SHA1, 30 s, 6 digits) ---------- */
  if ($("totpLab")) {
    const hex = (a) => [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
    let lastT = -1, seq = 0;
    const used = new Set();
    async function tick() {
      if (!alive) return;
      const now = Date.now() / 1000, T = Math.floor(now / 30), left = 30 - (now % 30);
      $("tBar").style.width = `${(left / 30) * 100}%`;
      if (T === lastT) return;
      lastT = T;
      const s = $("tSecret").value;
      if (!b32(s).length) { $("tCode").textContent = "------"; $("tSteps").textContent = "Secret ต้องเป็น Base32 (A–Z, 2–7)"; return; }
      const mine = ++seq;
      try {
        const r = await totp(s, T);
        if (!alive || mine !== seq) return;
        $("tCode").textContent = r.code.slice(0, 3) + " " + r.code.slice(3);
        $("tSteps").textContent =
          `T       = floor(${Math.floor(now)} / 30) = ${T}\n` +
          `counter = ${hex(r.msg)}  (8 bytes)\n` +
          `HMAC-SHA1(secret, counter)\n        = ${hex(r.mac)}\n` +
          `offset  = last nibble = ${r.off}\n` +
          `31-bit  = ${r.bin}\n` +
          `code    = ${r.bin} mod 10^6 = ${r.code}`;
      } catch (e) { $("tSteps").textContent = "เบราว์เซอร์นี้คำนวณ HMAC-SHA1 ไม่ได้"; }
    }
    async function check(raw, label, at) {
      const code = String(raw).replace(/\s/g, "");
      const T = at ?? Math.floor(Date.now() / 1000 / 30), s = $("tSecret").value, steps = [];
      if (!b32(s).length) { verdict($("tVerdict"), false, "ใส่ secret แบบ Base32 ก่อน", []); return; }
      if (!/^\d{6}$/.test(code)) { verdict($("tVerdict"), false, "รหัสต้องเป็นตัวเลข 6 หลัก", []); return; }
      let hit = null;
      for (const d of [-1, 0, 1]) {
        const r = await totp(s, T + d);
        const ok = r.code === code;
        steps.push([ok ? "p" : "s", `ช่วง T${d === 0 ? "" : d > 0 ? "+1" : "−1"} = ${r.code}${ok ? "  ← ตรง" : ""}`]);
        if (ok) hit = d;
      }
      let ok = hit !== null;
      const usedKey = `${s}:${T + (hit ?? 0)}`;
      if (ok && used.has(usedKey)) { ok = false; steps.push(["f", "รหัสของช่วงนี้ถูกใช้ไปแล้ว ใช้ซ้ำไม่ได้"]); }
      else if (ok) { used.add(usedKey); steps.push(["p", "บันทึกว่าใช้รหัสของช่วงนี้แล้ว (กันใช้ซ้ำภายในช่วงเวลา)"]); }
      else steps.push(["f", "ไม่ตรงกับช่วงใดใน ±1"]);
      verdict($("tVerdict"), ok, ok ? `ผ่าน${label ? ` (${label})` : ""}` : `ไม่ผ่าน${label ? ` (${label})` : ""}`, steps);
    }
    $("tCheck").onclick = () => check($("tInput").value.trim());
    $("tPrev").onclick = async () => { if (!b32($("tSecret").value).length) return check("", ""); const T = Math.floor(Date.now() / 30000); const r = await totp($("tSecret").value, T - 1); $("tInput").value = r.code; check(r.code, "รหัสช่วงก่อน ยังอยู่ในช่วงที่ยอมให้คลาด", T); };
    $("tOld").onclick = async () => { if (!b32($("tSecret").value).length) return check("", ""); const T = Math.floor(Date.now() / 30000); const r = await totp($("tSecret").value, T - 4); $("tInput").value = r.code; check(r.code, "รหัสเก่า 2 นาที หมดอายุแล้ว", T); };
    $("tSecret").addEventListener("input", () => { lastT = -1; tick(); });
    tick();
    const iv = setInterval(tick, 500);
    cleanups.push(() => clearInterval(iv));
  }

  /* ---------- JWT (ES256 via Web Crypto) ---------- */
  if ($("jwtLab")) {
    const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const b64uJson = (o) => b64u(te.encode(JSON.stringify(o)));
    const fromB64u = (s) => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
    const now = () => Math.floor(Date.now() / 1000);
    const base = () => ({ sub: "user_001", iss: "https://auth.example.com", aud: "erp-api", tenant_id: "company_001", scope: "invoice:read", iat: now(), exp: now() + 900, jti: "t-" + Math.random().toString(36).slice(2, 8) });
    $("jPayload").value = JSON.stringify(base(), null, 2);
    let keys = null, token = null;
    Promise.resolve().then(() => crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])).then((k) => { keys = k; if (alive) $("jAlg").textContent = "ES256 · kid=k1"; }).catch(() => { $("jAlg").textContent = "Web Crypto ใช้ไม่ได้"; });
    async function sign(payload) {
      const h = b64uJson({ alg: "ES256", typ: "JWT", kid: "k1" }), p = b64uJson(payload);
      const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, keys.privateKey, te.encode(`${h}.${p}`));
      return `${h}.${p}.${b64u(sig)}`;
    }
    function show(t) {
      const [h, p, s] = t.split(".");
      $("jToken").innerHTML = `<span class="jh">${esc(h)}</span>.<span class="jp">${esc(p)}</span>.<span class="js">${esc(s || "")}</span>\n\n<span class="muted">header  </span>${esc(new TextDecoder().decode(fromB64u(h)))}\n<span class="muted">payload </span>${esc(new TextDecoder().decode(fromB64u(p)))}\n<span class="muted">← payload อ่านได้ทุกคน ไม่ได้เข้ารหัส</span>`;
    }
    $("jSign").onclick = async () => {
      if (!keys) return;
      let payload;
      try { payload = JSON.parse($("jPayload").value); } catch (e) { payload = null; }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) { token = null; $("jToken").textContent = "Payload ต้องเป็น JSON object"; return; }
      token = await sign(payload); show(token);
      $("jVerdict").className = "verdict"; $("jVerdict").innerHTML = `<div class="vh">มี token แล้ว</div><p class="muted">เลือกวิธีส่งด้านบน</p>`;
    };
    async function verify(t) {
      const st = [], parts = t.split(".");
      let header, payload;
      try { header = JSON.parse(new TextDecoder().decode(fromB64u(parts[0]))); payload = JSON.parse(new TextDecoder().decode(fromB64u(parts[1]))); }
      catch (e) { return { ok: false, st: [["f", "decode ไม่ได้"]], code: "401 invalid_token" }; }
      if (header.alg !== "ES256") { st.push(["f", `alg = ${header.alg} ไม่อยู่ใน allowlist [ES256]`]); return { ok: false, st, code: "401 invalid_token (alg)" }; }
      st.push(["p", "alg = ES256 อยู่ใน allowlist"]);
      if (header.kid !== "k1") { st.push(["f", `ไม่รู้จัก kid ${header.kid}`]); return { ok: false, st, code: "401 invalid_token" }; }
      st.push(["p", "พบ public key ของ kid k1 ใน JWKS"]);
      const okSig = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, keys.publicKey, fromB64u(parts[2] || ""), te.encode(`${parts[0]}.${parts[1]}`));
      if (!okSig) { st.push(["f", "ลายเซ็นไม่ตรงกับ header.payload ที่ได้รับ"]); return { ok: false, st, code: "401 invalid_token (signature)" }; }
      st.push(["p", "ลายเซ็นถูกต้อง"]);
      if (payload.iss !== "https://auth.example.com") { st.push(["f", `iss = ${payload.iss}`]); return { ok: false, st, code: "401 invalid_token (iss)" }; }
      st.push(["p", "iss ตรง"]);
      const aud = [].concat(payload.aud);
      if (!aud.includes("erp-api")) { st.push(["f", `aud = ${aud.join(",")} ไม่มี erp-api`]); return { ok: false, st, code: "401 invalid_token (aud)" }; }
      st.push(["p", "aud มี erp-api"]);
      if (typeof payload.exp !== "number" || !(payload.exp > now())) { st.push(["f", `exp ผ่านไปแล้ว ${now() - payload.exp} วินาที`]); return { ok: false, st, code: "401 invalid_token (expired)" }; }
      st.push(["p", `exp เหลือ ${payload.exp - now()} วินาที`]);
      if (payload.nbf !== undefined && !(typeof payload.nbf === "number" && payload.nbf <= now())) { st.push(["f", "nbf ยังไม่ถึง (token ยังไม่เริ่มใช้ได้)"]); return { ok: false, st, code: "401 invalid_token (nbf)" }; }
      if (typeof payload.scope !== "string" || !payload.scope.split(" ").includes("invoice:read")) { st.push(["f", "scope ไม่มี invoice:read"]); return { ok: false, st, code: "403 insufficient_scope" }; }
      st.push(["p", `scope = ${payload.scope}`]);
      if (typeof payload.tenant_id !== "string" || typeof payload.sub !== "string") { st.push(["f", "ไม่มี sub หรือ tenant_id"]); return { ok: false, st, code: "401 invalid_token (claims)" }; }
      return { ok: true, st, code: `200 OK  principal=${payload.sub} tenant=${payload.tenant_id}` };
    }
    for (const b of document.querySelectorAll("[data-jv]")) b.onclick = async () => {
      if (!token) { verdict($("jVerdict"), false, "ยังไม่มี token", [["s", "กด \"เซ็นเป็น JWT\" ก่อน"]]); return; }
      const [h, p, s] = token.split("."), mode = b.dataset.jv;
      let t = token, label = "ส่งตามปกติ";
      const pl = JSON.parse(new TextDecoder().decode(fromB64u(p)));
      if (mode === "tamper") { pl.scope = pl.scope === "invoice:approve" ? "invoice:read admin:all" : "invoice:approve"; t = `${h}.${b64uJson(pl)}.${s}`; label = "แก้ payload แต่ใช้ลายเซ็นเดิม"; }
      if (mode === "none") { pl.scope = "invoice:approve"; t = `${b64uJson({ alg: "none", typ: "JWT" })}.${b64uJson(pl)}.`; label = "alg none"; }
      if (mode === "aud") { t = await sign({ ...pl, aud: "crm-api" }); label = "token ของ crm-api (เซ็นถูกต้อง)"; }
      if (mode === "exp") { t = await sign({ ...pl, iat: now() - 3600, exp: now() - 2700 }); label = "token หมดอายุ (เซ็นถูกต้อง)"; }
      const r = await verify(t);
      verdict($("jVerdict"), r.ok, `${r.ok ? "ผ่าน" : "ถูกปฏิเสธ"}: ${label}`, r.st, r.code);
    };
  }

  /* ---------- ABAC ---------- */
  if ($("abacLab")) {
    const fmt = (n) => "฿" + Number(n).toLocaleString("en-US");
    function evalAbac() {
      const role = (document.querySelector('input[name="aRole"]:checked') || {}).value;
      const amt = Number($("aAmt").value), same = $("aTenant").checked, own = $("aOwn").checked;
      $("aAmtV").textContent = fmt(amt);
      const rules = [
        [role === "Manager", `subject.position = ${role}`, "ต้องเป็น Manager"],
        [amt <= 100000, `resource.amount = ${fmt(amt)}`, "เกินวงเงิน ฿100,000"],
        [same, same ? "tenant ตรงกัน" : "tenant ต่างกัน", "ข้ามบริษัทไม่ได้"],
        [!own, own ? "ผู้ใช้เป็นคนสร้าง PO นี้" : "คนสร้างเป็นคนอื่น", "อนุมัติของตัวเองไม่ได้ (separation of duties)"],
      ];
      const fail = rules.filter((r) => !r[0]);
      verdict($("aVerdict"), !fail.length, fail.length ? `DENY: ${fail.map((r) => r[2]).join(" · ")}` : "ALLOW: ผ่านเงื่อนไขทั้งหมด", rules.map((r) => [r[0] ? "p" : "f", r[1]]));
    }
    for (const id of ["aAmt", "aTenant", "aOwn"]) $(id).addEventListener("input", evalAbac);
    for (const r of document.querySelectorAll('input[name="aRole"]')) r.addEventListener("change", evalAbac);
    evalAbac();
  }

  /* ---------- ReBAC ---------- */
  if ($("rebacLab")) {
    const TUPLES = [
      ["project:A", "owner", "user:book"],
      ["project:B", "viewer", "user:book"],
      ["project:B", "owner", "user:ann"],
      ["document:D1", "parent", "project:A"],
      ["document:D2", "parent", "project:B"],
      ["document:D2", "viewer", "user:ann"],
    ];
    const on = TUPLES.map(() => true);
    $("rTuples").innerHTML = TUPLES.map((t, i) => `<label class="check mono" for="rt${i}"><input type="checkbox" id="rt${i}" checked> ${esc(`${t[0]}#${t[1]}@${t[2]}`)}</label>`).join("");
    const has = (o, r, u) => TUPLES.some((t, i) => on[i] && t[0] === o && t[1] === r && t[2] === u);
    const parents = (o) => TUPLES.filter((t, i) => on[i] && t[0] === o && t[1] === "parent").map((t) => t[2]);
    function viewer(u, o, path) {
      if (o.startsWith("project:")) {
        if (has(o, "viewer", u)) return [...path, `${o}#viewer@${u}`];
        if (has(o, "owner", u)) return [...path, `${o}#owner@${u}  (owner นับเป็น viewer)`];
        return null;
      }
      if (has(o, "viewer", u)) return [...path, `${o}#viewer@${u}`];
      for (const p of parents(o)) {
        const r = viewer(u, p, [...path, `${o}#parent@${p}  → ตรวจ ${p}.viewer`]);
        if (r) return r;
      }
      return null;
    }
    function run() {
      TUPLES.forEach((_, i) => { on[i] = $(`rt${i}`).checked; });
      const u = $("rUser").value, o = $("rObj").value, path = viewer(u, o, []);
      verdict($("rVerdict"), !!path, path ? `ALLOW: ${u} เป็น viewer ของ ${o}` : `DENY: ไม่พบเส้นทางจาก ${u} ไป ${o}`,
        path ? path.map((p) => ["p", p]) : [["f", "ไม่มี tuple ตรง และไม่มีสิทธิ์ผ่าน parent"]]);
    }
    $("rTuples").addEventListener("change", run);
    $("rUser").addEventListener("change", run);
    $("rObj").addEventListener("change", run);
    run();
  }

  return () => { for (const f of cleanups) f(); };
}

/**
 * Wires a chapter page: sequence traces (.trace[data-flow]), the optional HMAC and signature labs,
 * the quiz (#quizBox) and the sticky chapter nav. Each part runs only when its markup is present.
 * @param {Record<string, any>} FLOWS step data keyed by data-flow id
 * @param {any[]} QUIZ [question, options, answerIndex, explanation]
 * @param {string} quizKey localStorage key for this chapter quiz answers
 */
export function initChapter(FLOWS, QUIZ, quizKey){
const cleanups=[];
let alive=true;cleanups.push(()=>{alive=false});
/* ---------- sequence trace renderer ---------- */
const NS="http://www.w3.org/2000/svg";
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
function el(tag,attrs,parent){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}

document.querySelectorAll(".trace").forEach(box=>{
  const F=FLOWS[box.dataset.flow];const id=box.dataset.flow;
  const COL=158,TOP=66,ROW=40;
  const W=F.actors.length*COL+170,H=TOP+F.steps.length*ROW+16;
  const ix={};F.actors.forEach((a,i)=>{ix[a.id]=i});
  const X=i=>i*COL+COL/2;
  box.innerHTML=`<div class="trace-bar"><span class="ttl">${esc(F.title)}</span>
    <button class="btn" data-a="prev">◀ ก่อนหน้า</button>
    <span class="ctr" data-a="ctr"></span>
    <button class="btn pri" data-a="next">ถัดไป ▶</button>
    <button class="btn" data-a="play">เล่นอัตโนมัติ</button></div>
    <div class="svgbox"></div><div class="detail" aria-live="polite"></div>`;
  const svg=el("svg",{viewBox:`0 0 ${W} ${H}`,width:W,height:H,role:"group","aria-label":F.title});
  box.querySelector(".svgbox").appendChild(svg);
  const defs=el("defs",{},svg);
  ["wire","key","ok","bad","muted"].forEach(k=>{const m=el("marker",{id:`m-${id}-${k}`,viewBox:"0 0 10 10",refX:"9",refY:"5",markerWidth:"7",markerHeight:"7",orient:"auto-start-reverse"},defs);el("path",{d:"M0 0L10 5L0 10z",style:`fill:var(--${k==="muted"?"muted":k})`},m)});
  F.actors.forEach((a,i)=>{
    const g=el("g",{class:"act"},svg);el("rect",{x:X(i)-68,y:8,width:136,height:a.s?44:34,rx:7},g);
    const t=el("text",{x:X(i),y:a.s?27:30,"text-anchor":"middle","font-size":"12.5","font-weight":"600"},g);t.textContent=a.l;
    if(a.s){const s=el("text",{x:X(i),y:43,"text-anchor":"middle",class:"sub"},g);s.textContent=a.s}
    el("line",{x1:X(i),y1:a.s?52:42,x2:X(i),y2:H-6,class:"life"},svg);
  });
  const rows=[];
  F.steps.forEach((s,n)=>{
    const y=TOP+n*ROW+22;const a=ix[s.f],b=ix[s.t];
    const self=a===b;const kind=self?"self k-"+s.k:"k-"+s.k+(s.rep?" k-rep":"");
    const g=el("g",{class:"row "+kind,tabindex:"0",role:"button"},svg);
    el("rect",{class:"hit",x:0,y:y-ROW/2-2,width:W,height:ROW},g);
    const num=el("text",{class:"num",x:6,y:y+4},g);num.textContent=String(n+1).padStart(2,"0");
    const mk=`url(#m-${id}-${self?"muted":s.k})`;
    if(self){
      el("path",{class:"ar",d:`M${X(a)} ${y-9} h30 v16 h-28`,"marker-end":mk},g);
      const t=el("text",{class:"lbl",x:X(a)+36,y:y+3},g);t.textContent=s.lb;
    }else{
      const dir=b>a?1:-1;
      el("line",{class:"ar",x1:X(a)+dir*3,y1:y+6,x2:X(b)-dir*3,y2:y+6,"marker-end":mk},g);
      const t=el("text",{class:"lbl",x:(X(a)+X(b))/2,y:y-1,"text-anchor":"middle"},g);t.textContent=s.lb;
    }
    g.addEventListener("click",()=>go(n));
    g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go(n)}});
    rows.push({g,y,a,b,self});
  });
  const pkt=el("circle",{r:5,class:"pkt",cx:-20,cy:-20},svg);
  const det=box.querySelector(".detail"),ctr=box.querySelector('[data-a="ctr"]');
  const bPrev=box.querySelector('[data-a="prev"]'),bNext=box.querySelector('[data-a="next"]'),bPlay=box.querySelector('[data-a="play"]');
  let cur=0,timer=null,raf=null;
  function go(n){
    cur=Math.max(0,Math.min(F.steps.length-1,n));
    rows.forEach((r,i)=>{r.g.classList.toggle("on",i===cur);r.g.classList.toggle("past",i<cur)});
    const s=F.steps[cur],r=rows[cur];
    ctr.textContent=`${cur+1} / ${F.steps.length}`;bPrev.disabled=cur===0;bNext.disabled=cur===F.steps.length-1;
    const from=F.actors[r.a].l,to=F.actors[r.b].l;
    let h=`<div class="dt"><span class="ctr">ขั้น ${cur+1}</span>${esc(s.ti||s.lb)}</div>`;
    h+=`<div class="chips"><span class="chip">${r.self?esc(from)+" ทำเอง":esc(from)+" → "+esc(to)}</span><span class="chip ${s.k==="key"?"key":s.k==="ok"?"ok":s.k==="bad"?"bad":"wire"}">${esc(s.lb)}</span></div>`;
    if(s.b)h+=`<p>${esc(s.b)}</p>`;
    if(s.chips)h+=`<div class="chips">${s.chips.map(c=>`<span class="chip ${c[0]}">${esc(c[1])}</span>`).join("")}</div>`;
    if(s.code)h+=`<pre>${esc(s.code)}</pre>`;
    if(s.checks)h+=`<div><b>สิ่งที่ตรวจ</b><ul class="checks">${s.checks.map(c=>`<li>${esc(c)}</li>`).join("")}</ul></div>`;
    if(s.tip)h+=`<div class="tip"><b>ออกสอบ:</b> ${esc(s.tip)}</div>`;
    det.innerHTML=h;
    {const pre=det.querySelector("pre");if(pre)pre.setAttribute("tabindex","0")}
    cancelAnimationFrame(raf);
    if(!r.self&&!reduced){const x1=X(r.a),x2=X(r.b),yy=r.y+6,t0=performance.now();
      const step=t=>{const p=Math.min(1,(t-t0)/650);pkt.setAttribute("cx",x1+(x2-x1)*p);pkt.setAttribute("cy",yy);pkt.style.fill=`var(--${s.k==="key"?"key":s.k==="ok"?"ok":s.k==="bad"?"bad":"wire"})`;if(p<1)raf=requestAnimationFrame(step);else pkt.setAttribute("cx",-20)};raf=requestAnimationFrame(step)}
  }
  function stop(){clearInterval(timer);timer=null;bPlay.textContent="เล่นอัตโนมัติ"}
  bPrev.onclick=()=>{stop();go(cur-1)};bNext.onclick=()=>{stop();go(cur+1)};
  bPlay.onclick=()=>{if(timer){stop();return}if(cur>=F.steps.length-1)go(0);bPlay.textContent="หยุด";timer=setInterval(()=>{if(cur>=F.steps.length-1){stop();return}go(cur+1)},2600)};
  cleanups.push(()=>{stop();cancelAnimationFrame(raf)});
  go(0);
});

/* ---------- helpers ---------- */
const te=new TextEncoder();
const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
const hex=buf=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
async function sha256hex(s){return hex(await crypto.subtle.digest("SHA-256",te.encode(s)))}
async function hmacB64(k,m){const key=await crypto.subtle.importKey("raw",te.encode(k),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64(await crypto.subtle.sign("HMAC",key,te.encode(m)))}
function ctEqual(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function verdict(node,ok,head,steps,resp){
  node.className="verdict "+(ok?"ok":"bad");
  node.innerHTML=`<div class="vh">${esc(head)}</div><ol class="vsteps">${steps.map(s=>`<li class="${s[0]}"><span class="mark">${s[0]==="p"?"ผ่าน":s[0]==="f"?"ตก":"ข้าม"}</span>${esc(s[1])}</li>`).join("")}</ol>${resp?`<div class="out">${esc(resp)}</div>`:""}`;
}

/* ---------- HMAC lab ---------- */
if(document.getElementById("hmacLab"))(function(){
  const SERVER_SECRET="demo-billing-shared-secret",WINDOW=300;
  const seen=new Set();let req=null;
  const $=id=>document.getElementById(id);
  async function build(){
    if(!$("hSecret").value){req=null;$("hBase").textContent="ใส่ Shared Secret ก่อน (ว่างไม่ได้)";$("hWire").textContent="";$("hVerdict").className="verdict bad";$("hVerdict").innerHTML=`<div class="vh">ยังเซ็นไม่ได้</div><p>Shared Secret ว่าง</p>`;return}
    const body=$("hBody").value,ts=Math.floor(Date.now()/1000);
    const nonce="n-"+hex(crypto.getRandomValues(new Uint8Array(6)));
    const bh=await sha256hex(body);
    const base=`POST\n/v1/journal-entries\n${ts}\n${nonce}\n${bh}`;
    const sig=await hmacB64($("hSecret").value,base);
    if(!alive)return;
    req={method:"POST",path:"/v1/journal-entries",ts,nonce,body,sig,keyId:"KEY001"};
    $("hBase").innerHTML=esc(base).replace(bh,`<span class="w">${bh}</span>`)+`\n\n<span class="k">MAC = HMAC-SHA256(secret, base)\n    = ${sig}</span>`;
    $("hWire").innerHTML=esc(`POST /v1/journal-entries HTTP/1.1\nHost: finance.example.com\nContent-Type: application/json\nX-Key-ID: KEY001\nX-Timestamp: ${ts}\nX-Nonce: ${nonce}\nX-Signature: ${sig}\n\n${body}`)+`\n\n<span class="ok">ไม่มี secret อยู่ใน request</span>`;
    $("hVerdict").className="verdict";$("hVerdict").innerHTML=`<div class="vh">Request พร้อมส่ง</div><p class="muted">nonce ${esc(nonce)} ยังไม่เคยถูกใช้</p>`;
  }
  async function send(sc){
    if(!req)await build();
    if(!req||!alive)return;
    if(sc==="replay"&&!seen.has(req.nonce))await send("normal");
    const r={...req};let now=r.ts+1;
    if(sc==="tamper"){try{const o=JSON.parse(r.body);const v=Number(o.amount)||0;o.amount=v===15000?150000:15000;r.body=JSON.stringify(o)}catch(e){r.body=r.body+" "}}
    if(sc==="late")now=r.ts+600;
    const st=[];let fail=null;
    st.push(["p","Key ID KEY001 พบและ active ผูกกับ billing-service"]);
    const skew=Math.abs(now-r.ts);
    if(skew>WINDOW){st.push(["f",`เวลาคลาด ${skew} วินาที เกิน ±${WINDOW}`]);fail="401 Unauthorized  (request_expired)"}
    else st.push(["p",`เวลาคลาด ${skew} วินาที อยู่ในช่วง`]);
    if(!fail){
      const bh=await sha256hex(r.body);const base=`POST\n/v1/journal-entries\n${r.ts}\n${r.nonce}\n${bh}`;
      st.push(["p","สร้าง signature base ใหม่จาก request ที่ได้รับ (body hash "+bh.slice(0,12)+"…)"]);
      const exp=await hmacB64(SERVER_SECRET,base);
      if(ctEqual(exp,r.sig))st.push(["p","MAC ตรงกัน (constant-time compare)"]);
      else{st.push(["f",`MAC ไม่ตรง: คาดว่า ${exp.slice(0,16)}… ได้ ${r.sig.slice(0,16)}…`]);fail="401 Unauthorized  (invalid_signature)"}
    }else st.push(["s","ไม่ต้องคำนวณ MAC"]);
    if(!fail){
      if(seen.has(r.nonce)){st.push(["f",`SET nonce NX ได้ nil: เคยเห็น ${r.nonce} แล้ว`]);fail="401 Unauthorized  (replayed_request)"}
      else{seen.add(r.nonce);st.push(["p","SET nonce NX EX 300 ได้ OK"])}
    }else st.push(["s","ไม่บันทึก nonce"]);
    if(!fail)st.push(["p","scope ledger:write อนุญาต"]);else st.push(["s","ไม่ตรวจ scope"]);
    const names={normal:"ส่งตามปกติ",tamper:"แก้ amount ระหว่างทาง",replay:"replay",late:"ส่งช้า 10 นาที"};
    const hint=!fail?"":fail.includes("replayed")?": nonce นี้เคยใช้แล้ว":fail.includes("expired")?": อยู่นอกช่วงเวลา":": ส่วนที่เซ็นถูกแก้หรือ secret ไม่ตรง MAC จึงไม่ตรง";
    verdict($("hVerdict"),!fail,fail?`ถูกปฏิเสธ (${names[sc]})${hint}`:`ผ่าน (${names[sc]})`,st,fail?`HTTP/1.1 ${fail}`:`HTTP/1.1 201 Created\n{"journal_entry_id":"JE-${r.nonce.slice(2,8)}","amount":${(()=>{try{return JSON.parse(r.body).amount}catch(e){return "?"}})()}}`);
  }
  $("hSign").onclick=build;
  for(const b of document.querySelectorAll("[data-sc]"))b.onclick=()=>send(b.dataset.sc);
  build();
})();

/* ---------- Signature lab ---------- */
if(document.getElementById("sigLab"))(function(){
  const $=id=>document.getElementById(id);let keys=null,alg=null,sig=null,signed=null;
  async function gen(){
    try{keys=await crypto.subtle.generateKey({name:"Ed25519"},false,["sign","verify"]);alg={name:"Ed25519"}}
    catch(e){keys=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);alg={name:"ECDSA",hash:"SHA-256"}}
    return keys;
  }
  (async()=>{
    try{
      await gen();
      const spki=b64(await crypto.subtle.exportKey("spki",keys.publicKey));
      $("sAlg").textContent=alg.name==="Ed25519"?"Ed25519":"ECDSA P-256 (เบราว์เซอร์นี้ไม่มี Ed25519)";
      $("sKeys").innerHTML=`<span class="k">Private key : อยู่ใน Web Crypto แบบ non-extractable (เหมือนอยู่ใน KMS)</span>\n<span class="w">Public key  : ${spki.slice(0,44)}…</span>\n              ลงทะเบียนใน Key Registry เป็น KEY001`;
    }catch(e){$("sKeys").textContent="เบราว์เซอร์นี้ใช้ Web Crypto ไม่ได้"}
  })();
  $("sSign").onclick=async()=>{
    if(!keys)return;const msg=$("sMsg").value;
    const fresh=await crypto.subtle.sign(alg,keys.privateKey,te.encode(msg));signed=msg;sig=fresh;
    $("sSigOut").innerHTML=`<span class="k">X-Signature: ${b64(sig)}</span>\n(${new Uint8Array(sig).length} bytes)`;
    $("sVerdict").className="verdict";$("sVerdict").innerHTML=`<div class="vh">เซ็นแล้ว</div><p class="muted">เลือกการตรวจด้านบน</p>`;
  };
  for(const b of document.querySelectorAll("[data-sv]"))b.onclick=async()=>{
    if(!sig){$("sVerdict").className="verdict bad";$("sVerdict").innerHTML=`<div class="vh">ยังไม่ได้เซ็น</div><p>กด "เซ็นด้วย Private Key" ก่อน</p>`;return}
    let msg=signed,s=sig;const mode=b.dataset.sv;const st=[["p","ดึง public key ของ KEY001 จาก registry"]];
    if(mode==="tamper"){msg=signed.replace(/"amount"\s*:\s*\d+/,'"amount":15000');if(msg===signed)msg=signed+" ";st.push(["p","ข้อความที่ได้รับ: amount ถูกเปลี่ยนเป็น 15000"])}
    if(mode==="forge"){const ev=await crypto.subtle.generateKey(alg.name==="Ed25519"?{name:"Ed25519"}:{name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);
      msg=signed.replace(/"amount"\s*:\s*\d+/,'"amount":99999');s=await crypto.subtle.sign(alg,ev.privateKey,te.encode(msg));st.push(["p","ผู้โจมตีสร้าง key pair ของตัวเอง แก้ amount เป็น 99999 แล้วเซ็นใหม่ แนบ X-Key-ID: KEY001"])}
    const ok=await crypto.subtle.verify(alg,keys.publicKey,s,te.encode(msg));
    st.push([ok?"p":"f",`Verify(publicKey KEY001, message, signature) = ${ok}`]);
    const why=mode==="tamper"?"ข้อความไม่ตรงกับที่เซ็น":mode==="forge"?"ลายเซ็นไม่ได้มาจาก private key ของ Billing":"";
    verdict($("sVerdict"),ok,ok?"ลายเซ็นถูกต้อง: มาจาก Billing และข้อความไม่ถูกแก้":`ถูกปฏิเสธ: ${why}`,st,ok?"HTTP/1.1 201 Created":"HTTP/1.1 401 Unauthorized  (invalid_signature)");
  };
})();

/* ---------- quiz ---------- */
if(document.getElementById("quizBox"))(function(){
  const box=document.getElementById("quizBox"),sc=document.getElementById("qScore");let ans={};
  try{const raw=JSON.parse(localStorage.getItem(quizKey)||"{}");ans={};if(raw&&typeof raw==="object")for(const [k,v] of Object.entries(raw)){const i=Number(k);if(Number.isInteger(i)&&QUIZ[i]&&Number.isInteger(v)&&v>=0&&v<QUIZ[i][1].length)ans[i]=v}}catch(e){ans={}}
  function save(){try{localStorage.setItem(quizKey,JSON.stringify(ans))}catch(e){}}
  function render(){
    box.innerHTML=QUIZ.map((q,i)=>`<div class="q" id="q${i}"><div class="qt"><span class="qn">${String(i+1).padStart(2,"0")}</span>${esc(q[0])}</div>${q[1].map((o,j)=>{
      const a=ans[i];const cls=a===undefined?"":j===q[2]?"right":j===a?"wrong":"";
      return `<label class="${cls}" for="q${i}o${j}"><input type="radio" name="q${i}" id="q${i}o${j}" value="${j}" ${a===j?"checked":""}>${esc(o)}</label>`}).join("")}${ans[i]!==undefined?`<div class="ex">${ans[i]===q[2]?"ถูกต้อง. ":"ยังไม่ใช่. "}${esc(q[3])}</div>`:""}</div>`).join("");
    const done=Object.keys(ans).length,right=Object.entries(ans).filter(([i,a])=>QUIZ[i]&&QUIZ[i][2]===a).length;
    sc.textContent=`ถูก ${right} / ตอบแล้ว ${done} จาก ${QUIZ.length}`;
  }
  const onQuiz=e=>{const m=e.target.name&&e.target.name.match(/^q(\d+)$/);if(!m)return;ans[m[1]]=Number(e.target.value);save();const y=scrollY,fid=e.target.id;render();scrollTo(0,y);const f=document.getElementById(fid);if(f)f.focus({preventScroll:true})};box.addEventListener("change",onQuiz);cleanups.push(()=>box.removeEventListener("change",onQuiz));
  document.getElementById("qReset").onclick=()=>{ans={};save();render()};
  render();
})();

/* ---------- nav highlight ---------- */
if(document.getElementById("navlinks"))(function(){
  const links=[...document.querySelectorAll("#navlinks a")];const map=new Map(links.map(a=>[a.getAttribute("href").slice(1),a]));
  const io=new IntersectionObserver(es=>{for(const e of es){if(e.isIntersecting){for(const l of links)l.classList.remove("on");const a=map.get(e.target.id);if(a){a.classList.add("on");const nv=a.parentElement;nv.scrollLeft=a.offsetLeft-nv.clientWidth/2+a.offsetWidth/2}}}},{rootMargin:"-40% 0px -55% 0px"});
  for(const s of document.querySelectorAll("section.ch"))io.observe(s);
  cleanups.push(()=>io.disconnect());
})();
/* ---------- keyboard access to regions that scroll sideways ---------- */
const markScrollers=()=>{for(const el of document.querySelectorAll(".tbl,.fig,.svgbox,.out,.detail pre,.wrap#navlinks")){const s=el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1;if(s&&!el.hasAttribute("tabindex")){el.setAttribute("tabindex","0");el.dataset.scrollTab="1"}else if(!s&&el.dataset.scrollTab){el.removeAttribute("tabindex");delete el.dataset.scrollTab}}};
for(const el of document.querySelectorAll(".out"))if(!el.hasAttribute("tabindex"))el.setAttribute("tabindex","0");
markScrollers();window.addEventListener("resize",markScrollers);cleanups.push(()=>window.removeEventListener("resize",markScrollers));
return ()=>{for(const f of cleanups)f()};
}

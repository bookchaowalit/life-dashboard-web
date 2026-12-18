/* Chapter page markup, rendered inside .m-learn. Edit as HTML; keep it free of backticks. */
const html = `<header class="top">
  <div class="wrap">
    <div class="eyebrow"><a class="back" href="/learn">← ทุกบท</a> · บท 12 · Machine-to-Machine Authentication</div>
    <h1>Service รู้ได้อย่างไรว่าใครกำลังเรียกมันอยู่</h1>
    <p class="lede">เวอร์ชันเห็นภาพของบทที่ 3 ทุกกลไกมีแผนภาพลำดับที่กดดูทีละขั้นได้ บอกว่าข้อความไหนวิ่งจากใครไปใคร ใช้ key อะไร และฝั่งรับตรวจอะไร มีห้องทดลอง HMAC และ Digital Signature ที่คำนวณจริงในเบราว์เซอร์ กล่องจุดออกสอบ และแบบทดสอบท้ายบท</p>
    <div class="legend">
      <span><i class="sw wire"></i>ข้อความที่วิ่งบนสาย</span>
      <span><i class="sw key"></i>Secret / Key ที่ต้องปกป้อง</span>
      <span><i class="sw rep"></i>คำตอบกลับ</span>
      <span><code>{ … }</code> = ส่งแบบเข้ารหัสแล้ว</span>
      <span><code>[ … ]K</code> = ล็อกหรือเซ็นด้วย key K</span>
    </div>
    <div class="ch-score-slot"></div>
  </div>
</header>

<nav class="chap" aria-label="สารบัญบท">
  <div class="wrap" id="navlinks">
    <a href="#overview"><b>0</b>ภาพรวม</a>
    <a href="#hmac"><b>1</b>HMAC</a>
    <a href="#sig"><b>2</b>Signature</a>
    <a href="#mtls"><b>3</b>mTLS</a>
    <a href="#wi"><b>4</b>Workload Identity</a>
    <a href="#spiffe"><b>5</b>SPIFFE/SPIRE</a>
    <a href="#krb"><b>6</b>Kerberos</a>
    <a href="#layers"><b>7</b>Layer</a>
    <a href="#system"><b>8</b>ระบบรวม</a>
    <a href="#exam"><b>★</b>สรุปสอบ</a>
    <a href="#quiz"><b>?</b>Quiz</a>
  </div>
</nav>

<main>
<!-- ============ 0 OVERVIEW ============ -->
<section class="ch" id="overview"><div class="wrap">
  <div class="ch-head"><span class="ch-num">0 · ภาพรวม</span><h2>ปัญหา: Finance API เชื่อใครได้บ้าง</h2></div>
  <p class="intro">ใน Solo Empire มี service หลายตัวเรียกกันผ่าน Internal Gateway โดยไม่มีคนกด Login ถ้า Finance API ดูแค่ชื่อที่ส่งมา ระบบแปลกปลอมก็อ้างชื่อ Billing ได้ทันที ทุกกลไกในบทนี้ตอบคำถามเดียวกัน คือ "มีหลักฐานอะไรที่คนอื่นปลอมไม่ได้"</p>
  <div class="fig">
    <svg viewBox="0 0 760 330" role="img" aria-label="แผนผัง service ของ Solo Empire">
      <defs>
        <marker id="ma" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--wire)"/></marker>
        <marker id="mb" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--bad)"/></marker>
      </defs>
      <g class="nd"><rect x="20" y="20" width="160" height="44" rx="8"/><text x="36" y="47">ERP Service</text></g>
      <g class="nd"><rect x="20" y="80" width="160" height="44" rx="8"/><text x="36" y="107">Billing Service</text></g>
      <g class="nd"><rect x="20" y="140" width="160" height="44" rx="8"/><text x="36" y="167">AI Platform</text></g>
      <g class="nd"><rect x="20" y="200" width="160" height="44" rx="8"/><text x="36" y="227">Commerce Service</text></g>
      <g class="nd evil"><rect x="20" y="266" width="160" height="48" rx="8"/><text x="36" y="287">ระบบแปลกปลอม</text><text class="s" x="36" y="304">อ้างว่า "ฉันคือ billing"</text></g>
      <g class="nd hub"><rect x="300" y="110" width="170" height="80" rx="10"/><text x="318" y="142">Internal Gateway</text><text class="s" x="318" y="163">ตรวจตัวตน · route</text><text class="s" x="318" y="178">ส่ง identity ต่อ</text></g>
      <g class="nd"><rect x="580" y="50" width="160" height="44" rx="8"/><text x="596" y="77">Finance API</text></g>
      <g class="nd"><rect x="580" y="128" width="160" height="44" rx="8"/><text x="596" y="155">Security API</text></g>
      <g class="nd"><rect x="580" y="206" width="160" height="44" rx="8"/><text x="596" y="233">Storage API</text></g>
      <path class="ln" d="M180 42 C240 42 250 130 298 135" marker-end="url(#ma)"/>
      <path class="ln" d="M180 102 C240 102 250 140 298 143" marker-end="url(#ma)"/>
      <path class="ln" d="M180 162 C240 162 250 155 298 155" marker-end="url(#ma)"/>
      <path class="ln" d="M180 222 C240 222 250 170 298 168" marker-end="url(#ma)"/>
      <path class="ln bad" d="M180 290 C250 290 260 200 320 192" marker-end="url(#mb)"/>
      <text x="200" y="262" style="fill:var(--bad);font-size:12px">ปลอมชื่อได้ไหม?</text>
      <text x="196" y="16" style="font-size:12px;fill:var(--muted)">Authenticated Requests</text>
      <path class="ln" d="M470 135 C520 130 530 75 578 72" marker-end="url(#ma)"/>
      <path class="ln" d="M470 150 L578 150" marker-end="url(#ma)"/>
      <path class="ln" d="M470 165 C520 170 530 225 578 228" marker-end="url(#ma)"/>
    </svg>
  </div>
  <div class="tbl"><table>
    <thead><tr><th>กลไก</th><th>ทำงานที่ระดับ</th><th>หลักฐานที่ใช้</th><th>ผู้ตรวจต้องมีอะไร</th><th>เหมาะกับ</th></tr></thead>
    <tbody>
      <tr><td><b>HMAC Request Signing</b></td><td>HTTP Message</td><td>MAC จาก Shared Secret</td><td>Secret ตัวเดียวกัน</td><td>Webhook, partner API, คู่สื่อสารน้อย</td></tr>
      <tr><td><b>Digital Signature</b></td><td>Cryptographic Message</td><td>ลายเซ็นจาก Private Key</td><td>Public Key เท่านั้น</td><td>หลายผู้ตรวจ, ต้องพิสูจน์ย้อนหลัง</td></tr>
      <tr><td><b>Mutual TLS</b></td><td>Transport Connection</td><td>Certificate + CertificateVerify</td><td>CA Trust Bundle</td><td>Service mesh, ธนาคาร, Open Banking</td></tr>
      <tr><td><b>Workload Identity</b></td><td>Runtime / Infrastructure</td><td>Credential อายุสั้นที่ platform ออกให้</td><td>เชื่อ platform/STS</td><td>Cloud-native, ไม่อยากแจก secret</td></tr>
      <tr><td><b>Kerberos</b></td><td>Network Identity Protocol</td><td>Ticket ที่ KDC ออก</td><td>Long-term key ของ service (keytab)</td><td>Active Directory, เครือข่ายองค์กร</td></tr>
    </tbody>
  </table></div>
</div></section>

<!-- ============ 1 HMAC ============ -->
<section class="ch" id="hmac"><div class="wrap">
  <div class="ch-head"><span class="ch-num">1 · HMAC Request Signing</span><h2>ส่งลายเซ็น ไม่ส่ง Secret</h2></div>
  <p class="intro">HMAC (Hash-based Message Authentication Code) พิสูจน์ 2 อย่าง คือผู้ส่งมี Shared Secret ที่ถูกต้อง และส่วนของ request ที่ถูกนำมาเซ็นไม่ถูกแก้ ต่างจาก API Key ตรงที่ secret ตัวจริงไม่เดินทางไปกับทุก request</p>
  <div class="grid2">
    <div class="panel"><h3>API Key</h3><p class="muted">Client <span class="mono" style="color:var(--key)">── X-API-Key: SECRET ──▶</span> Server</p><p style="margin-top:6px">ใครดักได้ header นี้ (log, proxy, TLS ถูกถอด) ก็ใช้ได้ตลอดจนกว่าจะเปลี่ยน key และ server ไม่รู้ว่า body ถูกแก้หรือเปล่า</p></div>
    <div class="panel"><h3>HMAC</h3><p class="muted">Client <span class="mono" style="color:var(--wire)">── X-Signature: MAC ──▶</span> Server</p><p style="margin-top:6px">สิ่งที่หลุดคือ MAC ของ request นี้เท่านั้น ใช้กับ request อื่นไม่ได้ แก้ body ก็ไม่ผ่าน และ timestamp + nonce กันการส่งซ้ำ</p></div>
  </div>
  <div class="trace" data-flow="hmac"></div>
  <div class="lab" id="hmacLab">
    <div class="lab-head"><h3>ห้องทดลอง HMAC (คำนวณ HMAC-SHA256 จริงด้วย Web Crypto)</h3><span class="eyebrow">Billing → Finance</span></div>
    <div class="cols">
      <div style="display:grid;gap:10px">
        <div class="eyebrow">ฝั่ง Billing (Client)</div>
        <label class="field" for="hSecret">Shared Secret ที่ Billing ใช้ (ลองแก้ = จำลองใช้ secret ผิดหรือ secret เก่าหลัง rotate)
          <input id="hSecret" value="demo-billing-shared-secret">
        </label>
        <label class="field" for="hBody">Body (JSON)
          <textarea id="hBody">{"transaction_id":"TX001","amount":1500}</textarea>
        </label>
        <div class="row-btns"><button class="btn pri" id="hSign">สร้าง request ใหม่ + เซ็น</button></div>
        <div class="eyebrow">Signature Base (สิ่งที่ถูกเซ็น)</div>
        <div class="out" id="hBase">กด "สร้าง request ใหม่ + เซ็น"</div>
        <div class="eyebrow">HTTP Request บนสาย</div>
        <div class="out" id="hWire"></div>
      </div>
      <div style="display:grid;gap:10px;align-content:start">
        <div class="eyebrow">ส่งไป Finance API แบบไหน</div>
        <div class="row-btns">
          <button class="btn" data-sc="normal">ส่งตามปกติ</button>
          <button class="btn" data-sc="tamper">มีคนแก้ amount ระหว่างทาง</button>
          <button class="btn" data-sc="replay">ส่ง request เดิมซ้ำ (replay)</button>
          <button class="btn" data-sc="late">ส่งถึงช้าไป 10 นาที</button>
        </div>
        <p class="muted" style="font-size:.84rem">Finance เก็บ secret ของ KEY001 เป็น <code>demo-billing-shared-secret</code> ยอมรับเวลาคลาดได้ ±300 วินาที และจำ nonce ที่ใช้แล้ว</p>
        <div class="verdict" id="hVerdict"><div class="vh">ยังไม่มี request ส่งมา</div><p class="muted">เลือกวิธีส่งด้านบน แล้วดูว่า middleware ตรวจผ่านหรือตกที่ขั้นไหน</p></div>
      </div>
    </div>
  </div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP D3 · CCSP · API security</span></div><ul>
    <li>HMAC ให้ <b>integrity + authenticity</b> แต่ <b>ไม่ให้ non-repudiation</b> เพราะทั้งสองฝั่งมี key เดียวกัน ฝั่ง server ก็สร้าง MAC ปลอมได้ ข้อสอบชอบหลอกตรงนี้</li>
    <li>HMAC ไม่ใช่การเข้ารหัส ข้อมูลยังอ่านได้ ต้องพึ่ง TLS สำหรับความลับ</li>
    <li>ทำไมไม่ใช้ <code>SHA256(key || message)</code> เฉยๆ: แบบนั้นโดน <b>length-extension attack</b> ได้ HMAC ใช้โครงสร้าง ipad/opad hash สองชั้นจึงกันได้</li>
    <li>เทียบ MAC ด้วย <b>constant-time compare</b> (<code>hmac.Equal</code>) เพื่อกัน timing attack ที่เดา MAC ทีละ byte</li>
    <li>Nonce + timestamp กัน replay ของ request ส่วน <b>Idempotency Key</b> กันผลทางธุรกิจซ้ำ (เช่นลง journal ซ้ำตอน client retry)</li>
    <li>ตัวอย่างของจริง: AWS SigV4 (<code>AWS4-HMAC-SHA256</code>), Stripe/GitHub webhook signature, มาตรฐานกลาง RFC 9421 HTTP Message Signatures</li>
  </ul></div>
</div></section>

<!-- ============ 2 SIGNATURE ============ -->
<section class="ch" id="sig"><div class="wrap">
  <div class="ch-head"><span class="ch-num">2 · Digital Signature</span><h2>เซ็นด้วย Private Key ตรวจด้วย Public Key</h2></div>
  <p class="intro">HMAC ใช้ key เดียวสองฝั่ง ส่วน digital signature ใช้ key pair ผู้ส่งเท่านั้นที่เซ็นได้ ผู้ตรวจกี่รายก็ได้ถือแค่ public key ซึ่งเปิดเผยได้ และสร้างลายเซ็นปลอมไม่ได้</p>
  <div class="trace" data-flow="sig"></div>
  <div class="lab" id="sigLab">
    <div class="lab-head"><h3>ห้องทดลอง Signature (เซ็นและตรวจจริงในเบราว์เซอร์)</h3><span class="eyebrow" id="sAlg">กำลังเตรียม key…</span></div>
    <div class="cols">
      <div style="display:grid;gap:10px">
        <div class="eyebrow">Key pair ของ Billing</div>
        <div class="out" id="sKeys">กำลังสร้าง key pair…</div>
        <label class="field" for="sMsg">Signature Base ที่จะเซ็น
          <textarea id="sMsg">POST
/v1/journal-entries
1797600000
n-8f2c41
{"transaction_id":"TX001","amount":1500}</textarea>
        </label>
        <div class="row-btns"><button class="btn pri" id="sSign">เซ็นด้วย Private Key</button></div>
        <div class="out" id="sSigOut">ยังไม่ได้เซ็น</div>
      </div>
      <div style="display:grid;gap:10px;align-content:start">
        <div class="eyebrow">Finance ตรวจด้วย Public Key จาก Key Registry</div>
        <div class="row-btns">
          <button class="btn" data-sv="ok">ตรวจ request ตามที่ส่งมา</button>
          <button class="btn" data-sv="tamper">แก้ amount เป็น 15000 แล้วตรวจ</button>
          <button class="btn" data-sv="forge">ผู้โจมตีเซ็นด้วย key ของตัวเอง</button>
        </div>
        <div class="verdict" id="sVerdict"><div class="vh">รอเซ็นก่อน</div><p class="muted">กด "เซ็นด้วย Private Key" แล้วเลือกการตรวจ</p></div>
      </div>
    </div>
  </div>
  <div class="tbl"><table>
    <thead><tr><th>คุณสมบัติ</th><th>HMAC</th><th>Digital Signature</th></tr></thead>
    <tbody>
      <tr><td>Key</td><td>Shared Secret</td><td>Private / Public Key</td></tr>
      <tr><td>ผู้ตรวจสร้างลายเซ็นใหม่ได้ไหม</td><td>ได้</td><td>ไม่ได้ ถ้ามีแค่ public key</td></tr>
      <tr><td>เผยแพร่ key ที่ใช้ตรวจ</td><td>ห้าม</td><td>ทำได้ (เช่น JWKS endpoint)</td></tr>
      <tr><td>Non-repudiation</td><td>ไม่มี</td><td>มี</td></tr>
      <tr><td>ความเร็ว</td><td>เร็วมาก</td><td>ขึ้นกับ algorithm (Ed25519 เร็ว, RSA verify เร็วแต่ sign ช้า)</td></tr>
      <tr><td>ใช้ที่ไหน</td><td>Webhook, SigV4</td><td>JWT (RS256/ES256/EdDSA), Passkey, code signing, mTLS CertificateVerify</td></tr>
    </tbody>
  </table></div>
  <div class="tbl"><table>
    <thead><tr><th>งานเข้ารหัส</th><th>หน้าที่</th><th>ใช้ key ของใคร</th></tr></thead>
    <tbody>
      <tr><td>Hashing</td><td>สร้าง digest จากข้อมูล ย้อนกลับไม่ได้</td><td>ไม่ใช้ key</td></tr>
      <tr><td>Encryption (asymmetric)</td><td>ให้อ่านได้เฉพาะผู้รับ</td><td><b>public key ของผู้รับ</b></td></tr>
      <tr><td>HMAC</td><td>ตรวจความถูกต้องด้วย secret ร่วม</td><td>shared secret</td></tr>
      <tr><td>Digital Signature</td><td>พิสูจน์ผู้ส่ง + ความถูกต้อง</td><td><b>private key ของผู้ส่ง</b></td></tr>
    </tbody>
  </table></div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP D3 · CCSP</span></div><ul>
    <li>ประโยคท่องจำ: <b>เซ็นด้วย private key ของผู้ส่ง ตรวจด้วย public key ของผู้ส่ง</b> / <b>เข้ารหัสด้วย public key ของผู้รับ ถอดด้วย private key ของผู้รับ</b></li>
    <li>Signature จริงๆ เซ็นที่ <b>hash ของข้อความ</b> แล้ว ไม่ได้ทำให้ข้อความเป็นความลับ</li>
    <li>Signature ให้ <b>non-repudiation</b> เพราะมีคนเดียวที่ถือ private key (ถ้า key อยู่ใน HSM/KMS ยิ่งพิสูจน์ได้)</li>
    <li>KMS/HSM เซ็นแทนได้โดย private key ไม่ออกจากเครื่อง (non-exportable) ข้อสอบ cloud ชอบถามว่าเก็บ signing key ที่ไหนดีที่สุด</li>
    <li>ยังต้องมี timestamp, nonce และ canonicalization เหมือน HMAC ลายเซ็นที่ถูกต้องก็ถูก replay ได้</li>
  </ul></div>
</div></section>

<!-- ============ 3 mTLS ============ -->
<section class="ch" id="mtls"><div class="wrap">
  <div class="ch-head"><span class="ch-num">3 · Mutual TLS</span><h2>ยืนยันกันทั้งสองฝั่งก่อน HTTP จะเริ่ม</h2></div>
  <p class="intro">mTLS ทำงานในระดับ connection ตอน TLS handshake ไม่ใช่ใน HTTP header TLS ปกติ client ตรวจ server ฝ่ายเดียว ส่วน mTLS server ขอ certificate จาก client ด้วย แล้วให้ client พิสูจน์ว่าถือ private key ของ certificate นั้นจริง</p>
  <div class="fig">
    <svg viewBox="0 0 760 210" role="img" aria-label="PKI hierarchy">
      <defs><marker id="mk" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--key)"/></marker></defs>
      <g class="nd hub"><rect x="290" y="10" width="180" height="48" rx="8"/><text x="306" y="31">Root CA</text><text class="s" x="306" y="48">Trust Anchor · เก็บ offline</text></g>
      <g class="nd"><rect x="290" y="82" width="180" height="48" rx="8"/><text x="306" y="103">Intermediate CA</text><text class="s" x="306" y="120">ออก cert ประจำวัน</text></g>
      <g class="nd"><rect x="60" y="152" width="250" height="48" rx="8"/><text x="76" y="173">Billing · client cert</text><text class="s" x="76" y="190">SAN: spiffe://…/services/billing · EKU clientAuth</text></g>
      <g class="nd"><rect x="450" y="152" width="250" height="48" rx="8"/><text x="466" y="173">Finance · server cert</text><text class="s" x="466" y="190">SAN: finance.internal · EKU serverAuth</text></g>
      <path class="ln key" d="M380 58 L380 80" marker-end="url(#mk)"/>
      <path class="ln key" d="M340 130 C300 140 230 140 200 150" marker-end="url(#mk)"/>
      <path class="ln key" d="M420 130 C460 140 530 140 560 150" marker-end="url(#mk)"/>
      <text x="392" y="74" style="font-size:12px;fill:var(--key)">ลงลายเซ็น</text>
    </svg>
    <p class="cap">ลูกศรสีอำพัน = CA ใช้ private key ของตัวเองเซ็น certificate ชั้นล่าง ผู้ตรวจไล่ chain ขึ้นไปจนเจอ root ที่อยู่ใน trust store</p>
  </div>
  <div class="trace" data-flow="mtls"></div>
  <div class="grid2">
    <div class="panel"><h3>Gateway ถอด TLS แล้ว Backend เชื่อใคร</h3>
      <p>ถ้า Gateway terminate mTLS แล้วเปิด connection ใหม่ไป Finance ตัว Finance ไม่เห็น certificate ของ Billing อีกต่อไป ทางที่ปลอดภัยคือ</p>
      <ul class="checks"><li>Gateway ออก internal token ที่เซ็นแล้ว (เช่น JWT อายุสั้น) ใส่ identity ของ caller</li><li>Gateway → Finance ใช้ mTLS อีกช่วง และ Finance รับ identity header เฉพาะจาก Gateway</li><li>หรือใช้ TLS passthrough ให้ Finance ตรวจ cert เอง</li></ul>
    </div>
    <div class="panel" style="border-color:var(--bad)"><h3 style="color:var(--bad)">ช่องโหว่ที่เจอบ่อย</h3>
      <p>Finance เชื่อ header <code>X-Client-Id: billing</code> ที่ใครก็ใส่มาได้ ถ้า request ไม่ได้ผ่าน Gateway (เช่น pod อื่นใน network เดียวกันเรียกตรง) ผู้โจมตีก็อ้างเป็น billing ได้ทันที</p>
      <p style="margin-top:6px">แก้: Gateway ต้อง<b>ลบ</b> header ชื่อนี้ที่มาจากภายนอกก่อนเสมอ และ backend ต้องปิดทางเข้าที่ไม่ผ่าน Gateway</p>
    </div>
  </div>
  <div class="tbl"><table>
    <thead><tr><th>ข้อมูล</th><th>เก็บที่ไหน</th><th>อายุ</th></tr></thead>
    <tbody>
      <tr><td>Private Key</td><td>Secret store / HSM / KMS / memory ของ sidecar</td><td>เท่ากับ cert</td></tr>
      <tr><td>Certificate</td><td>Certificate store หรือ runtime</td><td>วันถึงปี (mesh มักไม่กี่ชั่วโมง)</td></tr>
      <tr><td>CA Trust Bundle</td><td>Trust store</td><td>ยาว เปลี่ยนเมื่อ rotate CA</td></tr>
      <tr><td>TLS Session Keys</td><td>Memory ของ TLS library</td><td>อายุ connection</td></tr>
      <tr><td>Peer Identity → Service ID</td><td>Connection state → request context</td><td>ต่อ request</td></tr>
      <tr><td>Permission ของ service</td><td>Authorization store</td><td>ตาม policy</td></tr>
    </tbody>
  </table></div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP D3/D4 · CKS · AWS/GCP security</span></div><ul>
    <li>ข้อความที่พิสูจน์ว่าถือ private key จริงคือ <b>CertificateVerify</b> ส่วนข้อความ Certificate แค่ส่ง cert ซึ่งเป็นข้อมูลสาธารณะ ใครก็ copy ได้</li>
    <li>ใน TLS 1.3 <b>CertificateRequest และ client certificate ถูกส่งแบบเข้ารหัส</b> (หลัง ServerHello) ต่างจาก TLS 1.2 ที่ client cert วิ่งเป็น plaintext</li>
    <li>CSR มี public key + subject + ลายเซ็นของผู้ขอ <b>private key ไม่เคยถูกส่งไป CA</b></li>
    <li>การเพิกถอน: <b>CRL</b> (รายการ), <b>OCSP</b> (ถามทีละใบ), <b>OCSP stapling</b> (server แนบคำตอบมาเอง), หรือใช้ cert อายุสั้นแทนการเพิกถอน</li>
    <li>ตรวจ <b>EKU</b>: client cert ควรมี <code>clientAuth</code>, server cert มี <code>serverAuth</code> และตรวจชื่อใน <b>SAN</b> ไม่ใช่ CN</li>
    <li>mTLS ยืนยัน connection ทีเดียว ใช้ได้หลาย request ผ่าน connection เดิม (และ session resumption ลด full handshake)</li>
  </ul></div>
</div></section>

<!-- ============ 4 WORKLOAD IDENTITY ============ -->
<section class="ch" id="wi"><div class="wrap">
  <div class="ch-head"><span class="ch-num">4 · Workload Identity</span><h2>ให้ Infrastructure ยืนยันว่า Process นี้คือใคร</h2></div>
  <p class="intro">Billing มี 100 instance ถ้าใช้ access key ถาวรต้องแจก secret ให้ทั้ง 100 ตัวและตามเปลี่ยนเอง Workload Identity ให้ platform ที่รู้อยู่แล้วว่า instance นี้คืออะไร เป็นคนออก credential อายุสั้นให้ แอปไม่ต้องถือ secret ถาวร</p>
  <div class="grid2">
    <div class="panel" style="border-color:var(--bad)"><h3>ก่อน</h3><pre class="out">Application
├── ENV ACCESS_KEY=AKIA…      <span class="bad">ถาวร</span>
├── ENV SECRET_KEY=…          <span class="bad">หลุดใน log/image ได้</span>
└── Cloud SDK</pre></div>
    <div class="panel" style="border-color:var(--ok)"><h3>หลัง</h3><pre class="out">Application
└── Cloud SDK
    └── ขอ credential จาก platform
        AccessKeyId=ASIA…      <span class="ok">ชั่วคราว</span>
        SessionToken=…         <span class="ok">หมดอายุเอง</span></pre></div>
  </div>
  <div class="trace" data-flow="imds"></div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">AWS Security Specialty · AWS SAA · CCSP · GCP PCSE</span></div><ul>
    <li>Access key ขึ้นต้น <code>AKIA</code> = long-term (IAM user) ส่วน <code>ASIA</code> = temporary (STS) ต้องมี session token ด้วยเสมอ</li>
    <li><b>IMDSv2</b> เริ่มด้วย <code>PUT /latest/api/token</code> แล้วส่ง token ใน header ทุกครั้ง กัน SSRF แบบ GET ธรรมดา และ PUT response มี hop limit (ค่าเริ่มต้น 1) ทำให้ container ที่อยู่ลึกกว่าหนึ่ง hop เข้าไม่ถึง</li>
    <li>เหตุการณ์ที่ข้อสอบชอบยก: SSRF ไปอ่าน IMDSv1 แล้วได้ credential ของ role (กรณี Capital One 2019) วิธีแก้คือบังคับ IMDSv2 และให้ role สิทธิ์น้อยที่สุด</li>
    <li>ลำดับหา credential ของ SDK: ค่าที่ส่งในโค้ด → environment → shared config/profile → web identity (EKS IRSA/Pod Identity) → container endpoint (ECS) → IMDS (EC2)</li>
    <li>ใน Kubernetes บน cloud: AWS <b>IRSA / EKS Pod Identity</b>, GCP <b>Workload Identity</b>, Azure <b>Workload Identity</b> ผูก service account ของ pod กับ cloud role</li>
    <li>Workload identity federation: ระบบนอก cloud (เช่น GitHub Actions OIDC) แลก OIDC token เป็น credential ชั่วคราวได้ ไม่ต้องเก็บ key ใน CI</li>
  </ul></div>
</div></section>

<!-- ============ 5 SPIFFE ============ -->
<section class="ch" id="spiffe"><div class="wrap">
  <div class="ch-head"><span class="ch-num">5 · SPIFFE / SPIRE</span><h2>Identity มาตรฐานกลาง ไม่ผูกกับ Cloud เจ้าเดียว</h2></div>
  <p class="intro">SPIFFE คือมาตรฐานว่า identity ของ workload หน้าตาเป็นอย่างไรและพิสูจน์อย่างไร SPIRE คือโปรแกรมที่ทำตามมาตรฐานนั้น ใช้ได้ข้ามหลาย cluster หลาย cloud และเครื่อง on-prem</p>
  <div class="tbl"><table>
    <thead><tr><th colspan="3" class="mono" style="font-family:var(--f-mono);font-weight:500">spiffe://solo.example.com/services/billing</th></tr><tr><th>ส่วน</th><th>ค่า</th><th>ความหมาย</th></tr></thead>
    <tbody>
      <tr><td>Scheme</td><td class="mono">spiffe://</td><td>บอกว่าเป็น SPIFFE ID</td></tr>
      <tr><td>Trust Domain</td><td class="mono">solo.example.com</td><td>ขอบเขตความเชื่อถือ มี CA/trust bundle ของตัวเอง</td></tr>
      <tr><td>Path</td><td class="mono">/services/billing</td><td>ชื่อ workload ภายใน trust domain</td></tr>
    </tbody>
  </table></div>
  <div class="trace" data-flow="spire"></div>
  <div class="tbl"><table>
    <thead><tr><th>SVID</th><th>รูปแบบ</th><th>ใช้ทำอะไร</th><th>ข้อควรระวัง</th></tr></thead>
    <tbody>
      <tr><td><b>X.509-SVID</b></td><td>Certificate, SPIFFE ID อยู่ใน URI SAN</td><td>mTLS ระหว่าง service</td><td>ต้อง reload cert ใหม่ตอน rotate</td></tr>
      <tr><td><b>JWT-SVID</b></td><td>JWT ที่เซ็นแล้ว มี <code>sub</code> = SPIFFE ID, <code>aud</code></td><td>ผ่าน L7 proxy ที่ถอด TLS</td><td>เป็น bearer token ถูก replay ได้ ต้องจำกัด audience และอายุสั้น</td></tr>
    </tbody>
  </table></div>
  <div class="panel"><h3>Workload Identity, mTLS, Authorization ต่างกันอย่างไร</h3>
    <ul class="checks"><li><b>Workload Identity</b> ตอบว่า runtime นี้คือใคร และจะได้ credential อะไร</li><li><b>mTLS</b> เอา credential แบบ certificate ไปพิสูจน์ตัวตนบน connection</li><li><b>Authorization</b> ตอบว่า identity นั้นทำอะไรได้ (บทถัดไป)</li></ul>
  </div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">CKS · CNCF/Istio · Zero Trust</span></div><ul>
    <li><b>Node attestation</b> พิสูจน์ว่า agent รันบนเครื่องที่อนุญาต <b>Workload attestation</b> พิสูจน์ว่า process ที่ขอคือใคร โดยดูจาก kernel/kubelet ไม่ใช่เชื่อสิ่งที่ process บอก</li>
    <li>Workload API ไม่ต้องมี secret เริ่มต้น (ไม่มีปัญหาไก่กับไข่) เพราะ agent ดู PID ของ caller ผ่าน Unix socket</li>
    <li>Istio/Linkerd ใช้ identity รูปแบบ SPIFFE (<code>spiffe://cluster.local/ns/&lt;ns&gt;/sa/&lt;sa&gt;</code>) เพื่อทำ mTLS อัตโนมัติ</li>
    <li>แนวคิด Zero Trust: ไม่เชื่อเพราะอยู่ในเครือข่ายเดียวกัน ทุกการเรียกต้องมี identity ที่ตรวจได้</li>
  </ul></div>
</div></section>

<!-- ============ 6 KERBEROS ============ -->
<section class="ch" id="krb"><div class="wrap">
  <div class="ch-head"><span class="ch-num">6 · Kerberos</span><h2>Ticket สามทอด: AS, TGS, AP</h2></div>
  <p class="intro">Kerberos ให้ผู้ใช้หรือ service พิสูจน์ตัวตนครั้งเดียวกับ KDC แล้วได้ ticket ไปใช้กับ service อื่นโดยไม่ต้องพิมพ์ password ซ้ำ เจอมากใน Windows Active Directory ทุกอย่างพึ่ง symmetric key และเวลาที่ตรงกัน</p>
  <div class="tbl"><table>
    <thead><tr><th>Key</th><th>ใครรู้</th><th>ล็อกอะไร</th></tr></thead>
    <tbody>
      <tr><td><span class="chip key">K_user</span></td><td>ผู้ใช้ (มาจาก password) + KDC</td><td>pre-auth timestamp, ส่วนของ AS-REP ที่ client อ่าน</td></tr>
      <tr><td><span class="chip key">K_krbtgt</span></td><td>KDC เท่านั้น</td><td>TGT ทั้งใบ</td></tr>
      <tr><td><span class="chip key">K_c,tgs</span></td><td>Client + TGS (session key)</td><td>Authenticator ตอนขอ service ticket</td></tr>
      <tr><td><span class="chip key">K_svc</span></td><td>KDC + service (keytab)</td><td>Service ticket</td></tr>
      <tr><td><span class="chip key">K_c,s</span></td><td>Client + service (session key)</td><td>Authenticator ตอนใช้ service, AP-REP</td></tr>
    </tbody>
  </table></div>
  <div class="trace" data-flow="krb"></div>
  <div class="tbl"><table>
    <thead><tr><th>Kerberos</th><th>OAuth (หน้าที่ใกล้เคียง)</th><th>ต่างกันตรงไหน</th></tr></thead>
    <tbody>
      <tr><td>KDC</td><td>Authorization Server</td><td>KDC รู้ long-term key ของทุก principal</td></tr>
      <tr><td>TGT</td><td>Refresh token (บางรูปแบบ)</td><td>TGT ใช้ขอ ticket ให้ service ใดก็ได้ใน realm</td></tr>
      <tr><td>Service Ticket</td><td>Access token</td><td>Ticket ผูกกับ SPN เดียว เข้ารหัสด้วย key ของ service</td></tr>
      <tr><td>Symmetric key เป็นหลัก</td><td>JWT เซ็นด้วย asymmetric ได้</td><td>Kerberos ต้องอยู่ในเครือข่ายที่เห็น KDC</td></tr>
    </tbody>
  </table></div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP D5 · OSCP · CRTP · SC-300</span></div><ul>
    <li>Port <b>88</b> (TCP/UDP) · ต้องเวลาตรงกัน ค่าเริ่มต้นยอมคลาด <b>5 นาที</b> เพราะ authenticator มี timestamp กัน replay</li>
    <li><b>Golden Ticket</b> = ได้ hash ของ <code>krbtgt</code> แล้วปลอม TGT ได้เอง (ต้อง reset krbtgt สองรอบเพื่อแก้) · <b>Silver Ticket</b> = ได้ key ของ service แล้วปลอม service ticket ของ service นั้น</li>
    <li><b>Kerberoasting</b> = user ธรรมดาขอ service ticket ของ SPN ใดก็ได้ แล้วเอาไป crack offline หา password ของ service account → ใช้ password ยาว, gMSA, AES</li>
    <li><b>AS-REP Roasting</b> = บัญชีที่ปิด pre-authentication ตอบ AS-REP ให้ใครก็ได้ crack offline</li>
    <li><b>Pass-the-Ticket</b> = ขโมย ticket จาก memory ไปใช้ · KDC เป็น single point of failure จึงต้องมี DC หลายตัว</li>
    <li>AD ค่าเริ่มต้น: TGT อายุ 10 ชั่วโมง ต่ออายุได้ถึง 7 วัน · ข้อมูลกลุ่มสิทธิ์ของผู้ใช้อยู่ใน <b>PAC</b> ใน ticket</li>
  </ul></div>
</div></section>

<!-- ============ 7 LAYERS ============ -->
<section class="ch" id="layers"><div class="wrap">
  <div class="ch-head"><span class="ch-num">7 · Layer</span><h2>แต่ละกลไกทำงานอยู่ตรงไหน</h2></div>
  <p class="intro">แบ่งตามจุดที่นำไปใช้ ไม่ได้จับคู่ OSI model แบบตายตัว Workload identity อยู่ล่างสุดเพราะเป็นตัวออก credential ให้ชั้นบนใช้</p>
  <div class="stack">
    <div class="layer"><div><div class="ln1">Application &amp; Identity</div></div><div class="ln2">Password · Passkey · OIDC · Session · ตัวตนของ<b>มนุษย์</b></div></div>
    <div class="layer"><div><div class="ln1">HTTP Message</div></div><div class="ln2">API Key · Bearer JWT · HMAC · HTTP Message Signature (RFC 9421) · ตรวจทีละ request</div></div>
    <div class="layer"><div><div class="ln1">Transport Security</div></div><div class="ln2">TLS · mTLS · Client Certificate · ตรวจทีละ connection</div></div>
    <div class="layer"><div><div class="ln1">Network Access</div></div><div class="ln2">IPsec · 802.1X · EAP-TLS · Kerberos ในเครือข่ายองค์กร · ตรวจตอนเข้าเครือข่าย</div></div>
    <div class="layer"><div><div class="ln1">Runtime &amp; Infrastructure</div></div><div class="ln2">IAM Role · IMDS/STS · SPIFFE/SPIRE · Workload Identity · ออก credential ให้ชั้นบน</div></div>
  </div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">CISSP D4 · Security+</span></div><ul>
    <li><b>802.1X</b> มี 3 บทบาท: supplicant (เครื่อง), authenticator (switch/AP), authentication server (RADIUS) · <b>EAP-TLS</b> ใช้ cert ทั้งสองฝั่ง แข็งแรงที่สุดในตระกูล EAP</li>
    <li>IPsec: <b>AH</b> ให้ integrity/authentication, <b>ESP</b> ให้ confidentiality ด้วย · IKE ทำหน้าที่ตกลง key</li>
    <li>ชั้นต่างกันกันภัยต่างกัน การใช้ mTLS + token ระดับ message พร้อมกันเรียกว่า defense in depth</li>
  </ul></div>
</div></section>

<!-- ============ 8 SYSTEM ============ -->
<section class="ch" id="system"><div class="wrap">
  <div class="ch-head"><span class="ch-num">8 · ระบบรวม</span><h2>Book สร้าง Invoice ใน ERP: identity สองชั้นใน request เดียว</h2></div>
  <p class="intro">มนุษย์ยืนยันด้วย passkey, service ยืนยันด้วย workload identity + mTLS แล้ว Finance ตัดสินจากทั้งสองอย่าง เป็น reference architecture ที่เลือกมาเชื่อมกับ ERP ไม่ได้บังคับว่าทุกระบบต้องใช้ครบทุกชิ้น</p>
  <div class="trace" data-flow="system"></div>
  <div class="grid2">
    <div class="panel"><h3>Context ที่ Finance ได้รับ</h3><pre class="out">{
  "actor":  { "type": "user",    "id": "U001" },
  "caller": { "type": "service", "id": "erp-service" },
  "tenant_id": "T001",
  "action": "journal.create"
}</pre></div>
    <div class="panel"><h3>แต่ละช่องมาจากหลักฐานอะไร</h3>
      <ul class="checks">
        <li><b>actor</b> ← token ที่เซ็นโดย auth server (<code>sub</code>) ไม่ใช่ JSON ที่ ERP เขียนเอง</li>
        <li><b>caller</b> ← SPIFFE ID ใน client cert ของ mTLS</li>
        <li><b>tenant_id</b> ← claim ใน token ตรวจซ้ำกับ membership</li>
        <li><b>action</b> ← route + method ที่ถูกเรียก</li>
      </ul>
      <p class="muted" style="margin-top:6px">แยก actor กับ caller ช่วยทั้ง authorization ("ERP ทำแทน U001 ได้ไหม"), audit และ compliance</p>
    </div>
  </div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">CISSP D5 · OAuth/OIDC · Zero Trust</span></div><ul>
    <li><b>Token Exchange (RFC 8693)</b>: service แลก token ของผู้ใช้เป็น token ใหม่ที่มี <code>act</code> claim บอกว่าใครทำแทนใคร</li>
    <li><b>Confused deputy</b>: service ที่มีสิทธิ์สูงถูกหลอกให้ทำแทนผู้ใช้ที่ไม่มีสิทธิ์ ป้องกันด้วยการตรวจทั้ง actor และ caller</li>
    <li>Audit log ที่ดีเก็บทั้ง actor, caller, tenant, action, ผลลัพธ์ และ auth method</li>
  </ul></div>
</div></section>

<!-- ============ EXAM SUMMARY ============ -->
<section class="ch" id="exam"><div class="wrap">
  <div class="ch-head"><span class="ch-num">★ · สรุปสอบ</span><h2>บทนี้ไปออกสอบ cert ไหนบ้าง</h2></div>
  <div class="tbl"><table>
    <thead><tr><th>Certification</th><th>หัวข้อจากบทนี้ที่ต้องรู้</th><th>รูปแบบคำถามที่เจอ</th></tr></thead>
    <tbody>
      <tr><td><b>CompTIA Security+</b></td><td>PKI, CSR, CRL/OCSP, Kerberos, HMAC, digital signature, mutual authentication, 802.1X</td><td>เลือก control ที่ให้ non-repudiation, เลือก protocol ที่เหมาะกับสถานการณ์</td></tr>
      <tr><td><b>ISC2 CISSP</b></td><td>D3 Cryptography &amp; PKI, D4 TLS/IPsec/802.1X, D5 Kerberos, SSO, federation</td><td>ถามแบบผู้จัดการ: ทางที่ดีที่สุด/ทำอะไรก่อน, จุดอ่อนของ Kerberos</td></tr>
      <tr><td><b>ISC2 CCSP</b></td><td>KMS/HSM, key management, workload identity, secrets ใน cloud</td><td>ใครเป็นเจ้าของ key, เก็บ key ที่ไหน, shared responsibility</td></tr>
      <tr><td><b>AWS Security Specialty</b></td><td>IAM role, STS, IMDSv2, SigV4, KMS sign/verify, IRSA, ACM Private CA</td><td>Scenario: แอปบน EC2/EKS ควรได้ credential อย่างไร, แก้ SSRF</td></tr>
      <tr><td><b>Google PCSE / Azure AZ-500</b></td><td>Workload Identity Federation, managed identity, service account key</td><td>หลีกเลี่ยง service account key ถาวร</td></tr>
      <tr><td><b>CNCF CKS</b></td><td>ServiceAccount token, mTLS ใน service mesh, SPIFFE, ปิด automount token</td><td>Hands-on: ตั้งค่าให้ pod ไม่ได้ token เกินจำเป็น</td></tr>
      <tr><td><b>OSCP / CRTP / PNPT</b></td><td>Kerberoasting, AS-REP roasting, golden/silver ticket, pass-the-ticket</td><td>Hands-on โจมตี AD ในแล็บ</td></tr>
    </tbody>
  </table></div>
  <div class="tbl"><table>
    <thead><tr><th>ถ้าโจทย์บอกว่า…</th><th>ตอบ</th></tr></thead>
    <tbody>
      <tr><td>ต้องพิสูจน์ย้อนหลังได้ว่าผู้ส่งส่งจริง ปฏิเสธไม่ได้</td><td>Digital signature</td></tr>
      <tr><td>Webhook จาก partner ต้องรู้ว่า body ไม่ถูกแก้ ใช้ secret ร่วม</td><td>HMAC + timestamp</td></tr>
      <tr><td>Service ภายในต้องยืนยันกันทั้งสองฝั่ง ก่อนส่งข้อมูลใดๆ</td><td>mTLS</td></tr>
      <tr><td>แอปบน EC2 ต้องเข้าถึง S3 โดยไม่เก็บ access key</td><td>IAM role (instance profile) + IMDSv2</td></tr>
      <tr><td>Microservices หลาย cluster หลาย cloud ต้องมี identity เดียวกัน</td><td>SPIFFE/SPIRE</td></tr>
      <tr><td>พนักงาน login ครั้งเดียวแล้วเปิด file server ได้ในเครือข่าย AD</td><td>Kerberos</td></tr>
      <tr><td>Request ที่ถูกต้องถูกส่งซ้ำ</td><td>Nonce + timestamp (และ idempotency key ระดับธุรกิจ)</td></tr>
      <tr><td>Client cert ถูกขโมยแค่ไฟล์ .crt</td><td>ใช้ไม่ได้ ต้องมี private key ด้วยเพื่อผ่าน CertificateVerify</td></tr>
    </tbody>
  </table></div>
</div></section>

<!-- ============ QUIZ ============ -->
<section class="ch" id="quiz"><div class="wrap">
  <div class="ch-head"><span class="ch-num">? · Quiz</span><h2>แบบทดสอบท้ายบท</h2></div>
  <p class="intro">เลือกคำตอบแล้วดูเฉลยทันที คำตอบเก็บไว้ในเบราว์เซอร์นี้เท่านั้น</p>
  <div id="quizBox" style="display:grid;gap:12px"></div>
  <div class="row-btns"><button class="btn" id="qReset">ล้างคำตอบทั้งหมด</button></div>
  <div class="score" id="qScore">0 / 0</div>
</div></section>
</main>

`;

export default html;

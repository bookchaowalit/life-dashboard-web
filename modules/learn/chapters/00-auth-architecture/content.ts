/* Chapter page markup, rendered inside .m-learn. Edit as HTML; keep it free of backticks. */
const html = `<header class="top">
  <div class="wrap">
    <div class="eyebrow"><a class="back" href="/learn">← ทุกบท</a> · บท 00 · Authentication &amp; Authorization Architecture</div>
    <h1>ระบบ Auth มีกี่แบบ และแต่ละแบบออกแบบอย่างไร</h1>
    <p class="lede">JWT, Session และ OAuth ทำงานอยู่คนละชั้นของระบบ และใช้ร่วมกันได้ บทนี้เป็นแผนที่ของทั้งสาขา ทุกหัวข้อมีแผนภาพที่กดดูทีละขั้น ห้องทดลอง TOTP, JWT, ABAC และ ReBAC ที่ทำงานจริงในเบราว์เซอร์ และลิงก์ไปบทที่ลงลึกเรื่องนั้น</p>
    <div class="legend">
      <span><i class="sw wire"></i>ข้อความที่วิ่งบนสาย</span>
      <span><i class="sw key"></i>Secret / Credential / Token</span>
      <span><i class="sw ok"></i>ตรวจผ่าน</span>
      <span><i class="sw bad"></i>ถูกปฏิเสธ / ยกเลิก</span>
      <span><i class="sw rep"></i>คำตอบกลับ</span>
    </div>
    <div class="ch-score-slot"></div>
  </div>
</header>

<nav class="chap" aria-label="สารบัญบท">
  <div class="wrap" id="navlinks">
    <a href="#map"><b>1</b>ภาพรวม</a>
    <a href="#methods"><b>2</b>AuthN</a>
    <a href="#session"><b>3</b>Session/Token</a>
    <a href="#protocols"><b>4</b>Protocol</a>
    <a href="#machine"><b>5</b>Machine</a>
    <a href="#authz"><b>6</b>AuthZ</a>
    <a href="#pdp"><b>7</b>Policy Engine</a>
    <a href="#iam"><b>8</b>Enterprise IAM</a>
    <a href="#solo"><b>9</b>Solo Empire</a>
    <a href="#roadmap"><b>10</b>Roadmap</a>
    <a href="#exam"><b>★</b>สรุปสอบ</a>
    <a href="#quiz"><b>?</b>Quiz</a>
  </div>
</nav>

<main>
<!-- 1 MAP -->
<section class="ch" id="map"><div class="wrap">
  <div class="ch-head"><span class="ch-num">1 · ภาพรวม</span><h2>Auth คือหลายชั้นที่ต่อกัน ไม่ใช่สิ่งเดียว</h2></div>
  <p class="intro">คำว่า "ระบบ Auth" ครอบหลายส่วน แต่ละส่วนตอบคำถามคนละข้อ ถ้าแยกไม่ออกจะออกแบบผิดตั้งแต่ต้น เช่น เอา JWT มาใช้แทน authorization หรือคิดว่า OAuth คือการ login</p>
  <div class="stack">
    <div class="layer"><div><div class="ln1">Identity</div><div class="ln2">คุณคือใคร</div></div><div class="ln2">User · Application · Service · Device <span class="eg">ERP: Book มีบัญชีพนักงาน U001</span></div></div>
    <div class="layer"><div><div class="ln1">Authentication (AuthN)</div><div class="ln2">พิสูจน์ว่าเป็นตัวจริง</div></div><div class="ln2">Password · OTP · Passkey · Certificate <span class="eg">Book เข้าด้วย password + OTP</span></div></div>
    <div class="layer"><div><div class="ln1">Session &amp; Token</div><div class="ln2">จำว่ายืนยันแล้ว</div></div><div class="ln2">Session ID · JWT · Access Token <span class="eg">ไม่ต้อง login ทุก request</span></div></div>
    <div class="layer"><div><div class="ln1">Authorization (AuthZ)</div><div class="ln2">ทำอะไรได้บ้าง</div></div><div class="ln2">RBAC · ABAC · ReBAC · Policy <span class="eg">สร้าง PO ได้ แต่อนุมัติไม่ได้</span></div></div>
    <div class="layer"><div><div class="ln1">Protected Resource</div><div class="ln2">สิ่งที่ถูกปกป้อง</div></div><div class="ln2">API · Database · Application · File</div></div>
    <div class="layer"><div><div class="ln1">Audit &amp; Accountability</div><div class="ln2">ใครทำอะไร เมื่อไร</div></div><div class="ln2">Audit event · Log · Review <span class="eg">บันทึกว่า Book สร้าง PO-001 เวลาใด</span></div></div>
  </div>
  <h3>ระบบ Auth มีกี่แบบ: 8 หมวดที่เลือกประกอบกัน</h3>
  <p class="intro">ไม่มีจำนวนตายตัว เพราะแบ่งได้หลายมิติ เราไม่ได้เลือกแบบเดียว แต่หยิบหนึ่งอย่างหรือมากกว่าจากแต่ละหมวดมาประกอบเป็น Auth Architecture</p>
  <div class="tbl"><table>
    <thead><tr><th>หมวด</th><th>ตัวอย่าง</th><th>ตอบคำถาม</th><th>บทที่ลงลึก</th></tr></thead>
    <tbody>
      <tr><td><b>Authentication Methods</b></td><td>Password, OTP, Passkey, Biometric</td><td>พิสูจน์ตัวตนด้วยอะไร</td><td><a href="#methods">ข้อ 2</a> · บท 02, 09</td></tr>
      <tr><td><b>Session &amp; Token</b></td><td>Stateful Session, JWT, Opaque Token</td><td>จำผู้ใช้ระหว่าง request อย่างไร</td><td><a href="#session">ข้อ 3</a> · บท 03–05</td></tr>
      <tr><td><b>Authentication &amp; Federation Protocols</b></td><td>OIDC, SAML, Kerberos, LDAP Bind</td><td>หลายระบบแลกตัวตนกันอย่างไร</td><td><a href="#protocols">ข้อ 4</a> · บท 07, 08, 14</td></tr>
      <tr><td><b>Delegated Authorization</b></td><td>OAuth 2.0</td><td>ให้แอปอื่นเข้าถึงแทนเราอย่างไร</td><td><a href="#oauth">ข้อ 4.1</a> · บท 06</td></tr>
      <tr><td><b>Machine Identity</b></td><td>API Key, HMAC, mTLS, Workload Identity</td><td>service พิสูจน์ตัวเองอย่างไร</td><td><a href="#machine">ข้อ 5</a> · <a href="/learn/12-machine-identity">บท 12</a></td></tr>
      <tr><td><b>Authorization Models</b></td><td>RBAC, ABAC, ReBAC, ACL</td><td>ตัดสินสิทธิ์จากอะไร</td><td><a href="#authz">ข้อ 6</a> · บท 10, 11</td></tr>
      <tr><td><b>Identity Architecture</b></td><td>Centralized, Federated, Distributed</td><td>ตัวตนอยู่ที่ไหน ใครเป็นเจ้าของ</td><td><a href="#iam">ข้อ 8</a> · บท 13, 20</td></tr>
      <tr><td><b>Identity Lifecycle</b></td><td>Provisioning, Recovery, Revocation, Audit</td><td>บัญชีเกิด เปลี่ยน และตายอย่างไร</td><td><a href="#iam">ข้อ 8</a> · บท 15, 16</td></tr>
    </tbody>
  </table></div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP D5</span></div><ul>
    <li>ลำดับ <b>IAAA</b>: Identification (อ้างว่าเป็นใคร) → Authentication (พิสูจน์) → Authorization (ให้สิทธิ์) → Accountability (ตรวจย้อนได้) ข้อสอบชอบสลับ identification กับ authentication</li>
    <li>Accountability ต้องอาศัยตัวตนที่ไม่ใช้ร่วมกัน บัญชีกลาง (shared account) ทำลาย accountability</li>
    <li>AAA ในงานเครือข่าย: Authentication, Authorization, Accounting (RADIUS, TACACS+)</li>
  </ul></div>
</div></section>

<!-- 2 METHODS -->
<section class="ch" id="methods"><div class="wrap">
  <div class="ch-head"><span class="ch-num">2 · Authentication Methods</span><h2>พิสูจน์ตัวตนด้วยอะไร</h2></div>

  <h3 id="password">2.1 Password-based</h3>
  <p class="intro">ง่ายและคุ้นเคย แต่จุดอ่อนอยู่ทั้งตอนเก็บและตอนเดา เหมาะกับ web app, SaaS, ERP ทั่วไป และควรมี MFA ประกบ</p>
  <div class="trace" data-flow="password"></div>

  <h3 id="otp">2.2 OTP (One-Time Password)</h3>
  <div class="tbl"><table>
    <thead><tr><th>ประเภท</th><th>การทำงาน</th><th>ความแข็งแรง</th></tr></thead>
    <tbody>
      <tr><td>SMS OTP</td><td>ส่งรหัสไปเบอร์โทร</td><td>ต่ำสุด: SIM swap, ดัก SS7, phishing</td></tr>
      <tr><td>Email OTP</td><td>ส่งรหัสไปอีเมล</td><td>เท่ากับความปลอดภัยของบัญชีอีเมล</td></tr>
      <tr><td>TOTP (RFC 6238)</td><td>คำนวณจาก shared secret + เวลา (ทุก 30 วินาที)</td><td>ดีกว่า SMS แต่ยังถูก phishing แบบ real-time ได้</td></tr>
      <tr><td>HOTP (RFC 4226)</td><td>คำนวณจาก shared secret + counter</td><td>ต้อง sync counter ระหว่างสองฝั่ง</td></tr>
    </tbody>
  </table></div>
  <div class="trace" data-flow="otp"></div>
  <div class="lab" id="totpLab">
    <div class="lab-head"><h3>ห้องทดลอง TOTP (คำนวณจริง HMAC-SHA1 ตาม RFC 6238)</h3><span class="eyebrow">Authenticator App = Server</span></div>
    <div class="cols">
      <div style="display:grid;gap:10px">
        <label class="field" for="tSecret">Shared secret (Base32) ที่ QR code ส่งให้แอปตอนตั้งค่า
          <input id="tSecret" value="JBSWY3DPEHPK3PXP" autocomplete="off" spellcheck="false">
        </label>
        <div class="totp-code" id="tCode">------</div>
        <div class="totp-bar" aria-hidden="true"><b id="tBar"></b></div>
        <div class="out" id="tSteps">กำลังคำนวณ…</div>
      </div>
      <div style="display:grid;gap:10px;align-content:start">
        <label class="field" for="tInput">Server ตรวจรหัสที่ผู้ใช้กรอก (ยอมเวลาคลาด ±1 ช่วง)
          <input id="tInput" inputmode="numeric" maxlength="6" placeholder="กรอก 6 หลัก">
        </label>
        <div class="row-btns"><button class="btn pri" id="tCheck">ตรวจรหัส</button><button class="btn" id="tPrev">ลองรหัสของช่วงก่อนหน้า</button><button class="btn" id="tOld">ลองรหัสเมื่อ 2 นาทีก่อน</button></div>
        <div class="verdict" id="tVerdict"><div class="vh">ยังไม่ได้ตรวจ</div><p class="muted">Server คำนวณรหัสเองจาก secret เดียวกัน ไม่ต้องส่งรหัสใหม่ไปหาผู้ใช้</p></div>
      </div>
    </div>
  </div>

  <h3 id="magic">2.3 Passwordless: Magic Link</h3>
  <div class="trace" data-flow="magic"></div>

  <h3 id="passkey">2.4 Passkey / WebAuthn</h3>
  <p class="intro">ใช้ public key cryptography แทน password private key อยู่กับ authenticator ส่วน server เก็บแค่ public key ไม่ต้องรับหรือเก็บลายนิ้วมือหรือใบหน้า</p>
  <div class="trace" data-flow="passkey"></div>

  <h3 id="mfa">2.5 Multi-Factor Authentication</h3>
  <div class="tbl"><table>
    <thead><tr><th>Factor</th><th>ความหมาย</th><th>ตัวอย่าง</th></tr></thead>
    <tbody>
      <tr><td>Knowledge</td><td>สิ่งที่คุณรู้</td><td>Password, PIN, คำถามลับ</td></tr>
      <tr><td>Possession</td><td>สิ่งที่คุณมี</td><td>Security key, authenticator app, smart card</td></tr>
      <tr><td>Inherence</td><td>สิ่งที่คุณเป็น</td><td>ลายนิ้วมือ, ใบหน้า</td></tr>
    </tbody>
  </table></div>
  <div class="grid2">
    <div class="panel"><h3>ไม่ใช่ MFA</h3><p>Password + PIN, Password + คำถามลับ เพราะเป็น knowledge ทั้งคู่</p></div>
    <div class="panel"><h3>Step-up Authentication</h3><p>Login ปกติ แต่ขอยืนยันเพิ่มก่อนทำเรื่องเสี่ยง: อนุมัติจ่ายเงิน, เปลี่ยนบัญชีธนาคารคู่ค้า, เปลี่ยนสิทธิ์ admin, export ข้อมูลสำคัญ</p></div>
  </div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP D5 · SC-300</span></div><ul>
    <li>Password hashing: <b>Argon2id, bcrypt, scrypt, PBKDF2</b> · <b>salt</b> ต่อบัญชีกัน rainbow table · <b>pepper</b> คือ secret ที่เก็บแยกจาก DB</li>
    <li>แยกให้ออก: <b>brute force</b> (เดาหลายรหัสกับบัญชีเดียว) · <b>password spraying</b> (รหัสยอดนิยมกับหลายบัญชี) · <b>credential stuffing</b> (เอารหัสที่รั่วจากเว็บอื่นมาลอง)</li>
    <li>NIST SP 800-63B: ตรวจรหัสกับรายการที่เคยรั่ว, ไม่บังคับเปลี่ยนตามรอบเวลาถ้าไม่มีเหตุ, ไม่บังคับกฎผสมตัวอักษรแบบเดิม, SMS เป็น authenticator ที่ถูกจำกัด</li>
    <li><b>Phishing-resistant MFA</b> = FIDO2/WebAuthn, passkey, smart card (PIV) · OTP และ push ถูกหลอกได้ · <b>MFA fatigue</b> คือส่ง push ถี่จนผู้ใช้กดยอมรับ แก้ด้วย number matching</li>
    <li>Biometric: <b>FAR</b> (ยอมรับคนผิด, type II) · <b>FRR</b> (ปฏิเสธคนถูก, type I) · จุดที่เท่ากันคือ <b>CER/EER</b> ยิ่งต่ำยิ่งแม่น</li>
    <li>WebAuthn: ลงทะเบียน = <b>attestation</b> · login = <b>assertion</b> · <b>user presence</b> (แตะ) ต่างจาก <b>user verification</b> (PIN/biometric)</li>
  </ul></div>
</div></section>

<!-- 3 SESSION -->
<section class="ch" id="session"><div class="wrap">
  <div class="ch-head"><span class="ch-num">3 · Session &amp; Token</span><h2>Request ถัดไปมาจากคนเดิมหรือเปล่า</h2></div>
  <h3>3.1 Stateful Session</h3>
  <p class="intro">Client ได้แค่ session ID ข้อมูลจริงอยู่ที่ server ทุก backend instance อ่านจาก session store เดียวกัน ไม่ต้องให้ผู้ใช้กลับมา instance เดิม</p>
  <div class="trace" data-flow="session"></div>

  <h3 id="jwt">3.2 JWT-based</h3>
  <div class="tbl"><table>
    <thead><tr><th>Claim</th><th>หน้าที่</th><th>ฝั่ง API ต้องตรวจ</th></tr></thead>
    <tbody>
      <tr><td class="mono">sub</td><td>ตัวตนของผู้ใช้หรือ service</td><td>ใช้เป็น principal</td></tr>
      <tr><td class="mono">iss</td><td>ผู้ออก token</td><td>ตรงกับ issuer ที่เชื่อ</td></tr>
      <tr><td class="mono">aud</td><td>ระบบปลายทางที่ใช้ token ได้</td><td>มีชื่อ API ตัวเอง</td></tr>
      <tr><td class="mono">iat / exp / nbf</td><td>เวลาออก / หมดอายุ / เริ่มใช้</td><td>ยังอยู่ในช่วงเวลา</td></tr>
      <tr><td class="mono">scope</td><td>ขอบเขตการเข้าถึง</td><td>ครอบคลุม action ที่ขอ</td></tr>
      <tr><td class="mono">jti</td><td>ID ของ token</td><td>ใช้กับ denylist เมื่อต้อง revoke</td></tr>
    </tbody>
  </table></div>
  <div class="trace" data-flow="jwt"></div>
  <div class="lab" id="jwtLab">
    <div class="lab-head"><h3>ห้องทดลอง JWT (เซ็น ES256 และตรวจจริง)</h3><span class="eyebrow" id="jAlg">กำลังสร้าง key…</span></div>
    <div class="cols">
      <div style="display:grid;gap:10px">
        <label class="field" for="jPayload">Payload (claims)
          <textarea id="jPayload" rows="9"></textarea>
        </label>
        <div class="row-btns"><button class="btn pri" id="jSign">เซ็นเป็น JWT</button></div>
        <div class="out jwt-out" id="jToken">ยังไม่ได้เซ็น</div>
      </div>
      <div style="display:grid;gap:10px;align-content:start">
        <div class="eyebrow">ERP API ตรวจ token (aud ต้องเป็น erp-api)</div>
        <div class="row-btns">
          <button class="btn" data-jv="ok">ส่งตามปกติ</button>
          <button class="btn" data-jv="tamper">แก้ scope ใน payload เป็น invoice:approve</button>
          <button class="btn" data-jv="none">เปลี่ยน alg เป็น none ตัดลายเซ็นทิ้ง</button>
          <button class="btn" data-jv="aud">ใช้ token ของ crm-api มาเรียก</button>
          <button class="btn" data-jv="exp">ใช้ token ที่หมดอายุแล้ว</button>
        </div>
        <div class="verdict" id="jVerdict"><div class="vh">รอ token</div><p class="muted">กด "เซ็นเป็น JWT" ก่อน</p></div>
      </div>
    </div>
  </div>

  <h3 id="opaque">3.3 Opaque Token</h3>
  <div class="trace" data-flow="opaque"></div>

  <h3 id="refresh">3.4 Access Token + Refresh Token</h3>
  <div class="grid2">
    <div class="panel"><h3>Access Token</h3><p>ใช้เรียก resource API อายุสั้น (ตัวอย่าง 15 นาที) ถ้าหลุดก็เสียหายในช่วงสั้น</p></div>
    <div class="panel"><h3>Refresh Token</h3><p>ใช้ขอ access token ใหม่จาก Auth Server เท่านั้น อายุยาว (ตัวอย่าง 30 วัน) ต้องเก็บให้ดีกว่า access token</p></div>
  </div>
  <div class="trace" data-flow="refresh"></div>
  <div class="tbl"><table>
    <thead><tr><th>คุณสมบัติ</th><th>Session</th><th>JWT</th><th>Opaque Token</th></tr></thead>
    <tbody>
      <tr><td>เก็บสถานะที่ server</td><td>ใช่</td><td>ไม่จำเป็น</td><td>โดยทั่วไปใช่</td></tr>
      <tr><td>ตรวจโดยไม่เรียก Auth Server</td><td>ต้องมี session store</td><td>ได้</td><td>โดยทั่วไปไม่ได้</td></tr>
      <tr><td>ยกเลิกทันที</td><td>ง่าย</td><td>ต้องมีกลไกเสริม</td><td>ง่ายเมื่อไม่ cache</td></tr>
      <tr><td>Distributed system</td><td>รองรับ</td><td>เหมาะมาก</td><td>รองรับ</td></tr>
      <tr><td>ความซับซ้อน</td><td>ต่ำ–กลาง</td><td>กลาง–สูง</td><td>กลาง</td></tr>
    </tbody>
  </table></div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP · OSWE · Cloud</span></div><ul>
    <li><b>XSS</b> ขโมย token ที่เก็บใน localStorage ได้ · <b>CSRF</b> อาศัย cookie ที่ browser แนบให้เอง → cookie ต้อง HttpOnly + SameSite + CSRF token</li>
    <li><b>Session fixation</b> แก้ด้วยการออก ID ใหม่หลัง login · <b>session hijacking</b> คือขโมย ID ที่ใช้อยู่</li>
    <li>JWT: <b>JWS</b> = เซ็น (อ่านได้), <b>JWE</b> = เข้ารหัส · การโจมตี: <b>alg none</b>, <b>algorithm confusion</b> (เอา public key RS256 มาใช้เป็น secret HS256), ไม่ตรวจ aud, <b>kid</b> injection</li>
    <li>Refresh token: <b>rotation + reuse detection</b> · <b>sender-constrained token</b> ผูก token กับ key ของ client (DPoP, mTLS RFC 8705) ทำให้ token ที่ถูกขโมยใช้ไม่ได้</li>
  </ul></div>
</div></section>

<!-- 4 PROTOCOLS -->
<section class="ch" id="protocols"><div class="wrap">
  <div class="ch-head"><span class="ch-num">4 · Protocol</span><h2>มาตรฐานที่ระบบหลายตัวใช้แลกตัวตนและสิทธิ์</h2></div>

  <h3 id="oauth">4.1 OAuth 2.0: Authorization Framework</h3>
  <p class="intro">OAuth ไม่ใช่ protocol สำหรับ login โดยตรง โจทย์ของมันคือ "ให้แอปอ่าน Google Calendar ของผู้ใช้ได้ โดยไม่ต้องรู้ password ของ Google"</p>
  <div class="tbl"><table>
    <thead><tr><th>บทบาท</th><th>หน้าที่</th><th>ในตัวอย่าง</th></tr></thead>
    <tbody>
      <tr><td>Resource Owner</td><td>เจ้าของข้อมูล</td><td>Book</td></tr>
      <tr><td>Client</td><td>แอปที่ขอสิทธิ์</td><td>ERP ที่อยากอ่านปฏิทิน</td></tr>
      <tr><td>Authorization Server</td><td>อนุมัติและออก token</td><td>accounts.google.com</td></tr>
      <tr><td>Resource Server</td><td>API ที่เก็บข้อมูลจริง</td><td>Calendar API</td></tr>
    </tbody>
  </table></div>
  <div class="trace" data-flow="pkce"></div>
  <div class="tbl"><table>
    <thead><tr><th>Grant</th><th>ใช้กับ</th><th>สถานะ</th></tr></thead>
    <tbody>
      <tr><td>Authorization Code + PKCE</td><td>Web, SPA, Mobile</td><td><span class="chip ok">ใช้</span></td></tr>
      <tr><td>Client Credentials</td><td>Service-to-service</td><td><span class="chip ok">ใช้</span></td></tr>
      <tr><td>Device Authorization</td><td>TV, CLI, อุปกรณ์ที่พิมพ์ยาก</td><td><span class="chip ok">ใช้</span></td></tr>
      <tr><td>Refresh Token</td><td>ต่ออายุการเข้าถึง</td><td><span class="chip ok">ใช้</span></td></tr>
      <tr><td>Implicit</td><td>SPA ยุคเก่า (token มาใน URL fragment)</td><td><span class="chip bad">เลิกใช้</span></td></tr>
      <tr><td>Resource Owner Password Credentials</td><td>แอปรับ password ผู้ใช้เอง</td><td><span class="chip bad">เลิกใช้</span></td></tr>
    </tbody>
  </table></div>

  <h3 id="oidc">4.2 OpenID Connect</h3>
  <p class="intro">OIDC เพิ่มชั้น authentication บน OAuth 2.0 ด้วย ID Token เหมาะกับ "Login with Google / Microsoft" และ centralized login ขององค์กร (flow เหมือน Authorization Code ข้างบน เพิ่ม scope <code>openid</code> และ <code>nonce</code>)</p>
  <div class="grid2">
    <div class="tbl"><table>
      <thead><tr><th>Token</th><th>ให้ใคร</th><th>หน้าที่</th></tr></thead>
      <tbody>
        <tr><td>ID Token</td><td>Client</td><td>บอกว่าใคร login (JWT เสมอ)</td></tr>
        <tr><td>Access Token</td><td>Resource API</td><td>ใช้เรียก API</td></tr>
        <tr><td>Refresh Token</td><td>Auth Server</td><td>ขอ token ใหม่</td></tr>
      </tbody>
    </table></div>
    <div class="panel"><h3>Endpoint</h3><pre class="out">GET  /.well-known/openid-configuration
GET  /authorize
POST /token
GET  /userinfo
GET  /jwks
POST /revoke      (RFC 7009)
POST /introspect  (RFC 7662)</pre><p class="muted" style="font-size:.84rem">ที่เปิดจริงขึ้นกับ implementation ดูได้จาก discovery document</p></div>
  </div>

  <h3 id="saml">4.3 SAML 2.0</h3>
  <p class="intro">มาตรฐาน federation ของ enterprise ใช้ XML assertion ที่เซ็นแล้ว ตัวอย่าง: บริษัทลูกค้ามี IdP ของตัวเอง พนักงานใช้บัญชีบริษัทเข้า ERP SaaS ของเราได้</p>
  <div class="trace" data-flow="saml"></div>
  <div class="tbl"><table>
    <thead><tr><th></th><th>OIDC</th><th>SAML</th></tr></thead>
    <tbody>
      <tr><td>รูปแบบข้อมูล</td><td>JSON / JWT</td><td>XML Assertion</td></tr>
      <tr><td>เหมาะกับ</td><td>Web, mobile, API สมัยใหม่</td><td>Enterprise web SSO</td></tr>
      <tr><td>พื้นฐาน</td><td>OAuth 2.0</td><td>SAML protocol + bindings</td></tr>
      <tr><td>ชื่อฝั่งแอป</td><td>Relying Party (RP)</td><td>Service Provider (SP)</td></tr>
    </tbody>
  </table></div>

  <h3 id="ldap">4.4 LDAP</h3>
  <p class="intro">Protocol สำหรับเข้าถึง directory (users, groups, OU) ไม่ใช่ SSO แต่ใช้ bind ตรวจ credential ได้</p>
  <div class="trace" data-flow="ldap"></div>

  <h3 id="kerberos">4.5 Kerberos</h3>
  <div class="panel"><p>Ticket-based protocol ของเครือข่ายองค์กรและ Active Directory: Client → AS ได้ TGT → TGS ได้ service ticket → ใช้กับ service โดยไม่ส่ง password ไปทุก service</p>
  <p style="margin-top:6px">แผนภาพเต็ม 11 ขั้นพร้อม key ที่ล็อกแต่ละ ticket และการโจมตี (Kerberoasting, Golden/Silver Ticket) อยู่ใน <a href="/learn/12-machine-identity#krb">บท 12 หัวข้อ Kerberos</a></p></div>

  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP D5 · SC-300 · Cloud</span></div><ul>
    <li>OAuth = <b>authorization</b> · OIDC = <b>authentication</b> บน OAuth · SAML = <b>authentication + attributes</b> ด้วย XML · ข้อสอบถามบ่อยว่า "ใช้อะไรทำ SSO กับ SaaS" (SAML/OIDC) vs "ให้แอปเข้าถึง API แทนผู้ใช้" (OAuth)</li>
    <li>PKCE: <code>code_verifier</code> → <code>code_challenge</code> = SHA256 (method <b>S256</b>) กันขโมย code · <b>state</b> กัน CSRF · <b>redirect_uri</b> ต้องตรงทุกตัวอักษร (open redirect)</li>
    <li>OIDC: <b>nonce</b> ผูก ID token กับ request กัน replay · API ห้ามรับ ID token แทน access token</li>
    <li>SAML: <b>SP-initiated</b> vs <b>IdP-initiated</b> (แบบหลังเสี่ยงกว่าเพราะไม่มี InResponseTo) · <b>XML Signature Wrapping</b> · bindings: HTTP-Redirect, HTTP-POST, Artifact</li>
    <li>LDAP port <b>389</b> (StartTLS) / LDAPS <b>636</b> · Global Catalog 3268/3269 · <b>LDAP injection</b> · anonymous bind</li>
  </ul></div>
</div></section>

<!-- 5 MACHINE -->
<section class="ch" id="machine"><div class="wrap">
  <div class="ch-head"><span class="ch-num">5 · Machine-to-Machine</span><h2>Service ก็ต้องมีตัวตนของตัวเอง</h2></div>
  <p class="intro">Application, microservice, server และ IoT device ไม่มีคนมากด login หัวข้อนี้มีบทเต็มแยกไว้แล้ว ด้านล่างเป็นภาพรวมและส่วนที่บท 12 ยังไม่ครอบคลุม</p>
  <div class="tbl"><table>
    <thead><tr><th>วิธี</th><th>หลักการ</th><th>เหมาะกับ</th><th>ดูต่อ</th></tr></thead>
    <tbody>
      <tr><td><b>API Key</b></td><td>ส่ง secret ไปทุก request</td><td>Public API ที่ขาย, developer platform, usage billing</td><td>ด้านล่าง</td></tr>
      <tr><td><b>HTTP Basic</b></td><td><code>Authorization: Basic base64(user:pass)</code> Base64 ไม่ใช่การเข้ารหัส</td><td>ระบบภายในเก่า ใช้ผ่าน HTTPS เท่านั้น</td><td>—</td></tr>
      <tr><td><b>HMAC Signing</b></td><td>เซ็น method, path, timestamp, nonce, body hash</td><td>Webhook, payment, financial/partner API</td><td><a href="/learn/12-machine-identity#hmac">บท 12 ข้อ 1</a></td></tr>
      <tr><td><b>OAuth Client Credentials</b></td><td>service ขอ access token ด้วยตัวตนตัวเอง</td><td>Service-to-service ที่มี Authorization Server กลาง</td><td>ด้านล่าง</td></tr>
      <tr><td><b>mTLS</b></td><td>ตรวจ certificate ทั้งสองฝั่ง</td><td>Service mesh, ธนาคาร, ผูก token กับ cert</td><td><a href="/learn/12-machine-identity#mtls">บท 12 ข้อ 3</a></td></tr>
      <tr><td><b>Workload Identity</b></td><td>runtime ได้ credential อายุสั้นจาก platform</td><td>Cloud-native, Kubernetes</td><td><a href="/learn/12-machine-identity#wi">บท 12 ข้อ 4–5</a></td></tr>
    </tbody>
  </table></div>
  <div class="grid2">
    <div class="panel"><h3>ออกแบบตาราง API Key</h3><pre class="out">api_keys
├── id
├── tenant_id
├── principal_id
├── key_prefix     <span class="w">sk_live_7f3a</span>  ← ให้ผู้ใช้จำได้ / ค้นหา
├── key_hash       <span class="k">SHA-256(key)</span>  ← key สุ่มยาวพอ hash เร็วได้
├── scopes
├── expires_at
├── revoked_at
└── last_used_at</pre>
      <p style="margin-top:8px">แสดง key เต็มให้ผู้ใช้ครั้งเดียวตอนสร้าง ตัวอย่าง: Thai Business API ใช้ key บอกว่าเป็นลูกค้าคนไหน ใช้ service ใดได้ และใช้ไปกี่ครั้ง</p></div>
    <div style="min-width:0"><div class="trace" data-flow="clientcred"></div></div>
  </div>
</div></section>

<!-- 6 AUTHZ -->
<section class="ch" id="authz"><div class="wrap">
  <div class="ch-head"><span class="ch-num">6 · Authorization</span><h2>รู้แล้วว่าเป็นใคร ทำอะไรได้บ้าง</h2></div>

  <h3>6.1 RBAC: สิทธิ์ตามบทบาท</h3>
  <div class="grid2">
    <div class="fig"><svg viewBox="0 0 560 240" role="img" aria-label="RBAC user role permission" style="min-width:0">
      <defs><marker id="rbm" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--wire)"/></marker></defs>
      <g class="nd hub"><rect x="10" y="95" width="110" height="48" rx="8"/><text x="26" y="116">User: Book</text><text class="s" x="26" y="133">user_001</text></g>
      <g class="nd"><rect x="200" y="40" width="130" height="40" rx="8"/><text x="216" y="65">Accountant</text></g>
      <g class="nd"><rect x="200" y="160" width="130" height="40" rx="8"/><text x="216" y="185">Purchaser</text></g>
      <g class="nd"><rect x="410" y="14" width="140" height="34" rx="8"/><text x="424" y="36" style="font-size:12px">invoice.read</text></g>
      <g class="nd"><rect x="410" y="64" width="140" height="34" rx="8"/><text x="424" y="86" style="font-size:12px">invoice.create</text></g>
      <g class="nd"><rect x="410" y="142" width="140" height="34" rx="8"/><text x="424" y="164" style="font-size:12px">po.read</text></g>
      <g class="nd"><rect x="410" y="192" width="140" height="34" rx="8"/><text x="424" y="214" style="font-size:12px">po.create</text></g>
      <path class="ln" d="M120 112 C160 100 170 62 198 60" marker-end="url(#rbm)"/>
      <path class="ln" d="M120 126 C160 140 170 180 198 180" marker-end="url(#rbm)"/>
      <path class="ln" d="M330 56 L408 32" marker-end="url(#rbm)"/>
      <path class="ln" d="M330 64 L408 80" marker-end="url(#rbm)"/>
      <path class="ln" d="M330 176 L408 160" marker-end="url(#rbm)"/>
      <path class="ln" d="M330 184 L408 208" marker-end="url(#rbm)"/>
      <text x="138" y="96" style="font-size:12px;fill:var(--muted)">user_roles</text>
      <text x="334" y="122" style="font-size:12px;fill:var(--muted)">role_permissions</text>
    </svg></div>
    <div class="tbl"><table class="matrix">
      <thead><tr><th>Permission</th><th>Accountant</th><th>Manager</th><th>Auditor</th></tr></thead>
      <tbody>
        <tr><td>invoice.read</td><td class="y">✓</td><td class="y">✓</td><td class="y">✓</td></tr>
        <tr><td>invoice.create</td><td class="y">✓</td><td class="n">—</td><td class="n">—</td></tr>
        <tr><td>invoice.approve</td><td class="n">—</td><td class="y">✓</td><td class="n">—</td></tr>
        <tr><td>audit.read</td><td class="n">—</td><td class="n">—</td><td class="y">✓</td></tr>
      </tbody>
    </table></div>
  </div>
  <p class="intro">ตาราง: <code>users</code> · <code>roles</code> · <code>permissions</code> · <code>user_roles</code> · <code>role_permissions</code> (สังเกตว่าคนสร้าง invoice กับคนอนุมัติเป็นคนละ role: separation of duties) ข้อจำกัดคือ <b>role explosion</b>: Accountant Bangkok, Accountant Chiang Mai, Senior Accountant Bangkok …</p>

  <h3>6.2 ABAC: สิทธิ์จาก attribute และเงื่อนไข</h3>
  <div class="tbl"><table>
    <thead><tr><th>Attribute</th><th>ตัวอย่าง</th></tr></thead>
    <tbody>
      <tr><td>Subject</td><td>department, position, user ID</td></tr>
      <tr><td>Resource</td><td>owner, tenant, amount</td></tr>
      <tr><td>Action</td><td>read, create, approve</td></tr>
      <tr><td>Environment</td><td>เวลา, เครือข่าย, ระดับความเสี่ยง</td></tr>
    </tbody>
  </table></div>
  <div class="lab" id="abacLab">
    <div class="lab-head"><h3>ABAC Policy Simulator: อนุมัติ Purchase Order</h3><span class="eyebrow">PDP ประเมินทีละเงื่อนไข</span></div>
    <pre class="out">allow approve(PO) if
  subject.position   == "Manager"
  and resource.amount   &lt;= 100,000
  and resource.tenant   == subject.tenant
  and resource.created_by != subject.id
otherwise deny   (deny by default)</pre>
    <div class="cols">
      <div style="display:grid;gap:12px">
        <div class="field"><span>ตำแหน่งผู้ใช้ (subject)</span>
          <div class="seg" role="radiogroup" aria-label="ตำแหน่ง"><label><input type="radio" name="aRole" value="Manager" checked> Manager</label><label><input type="radio" name="aRole" value="Staff"> Staff</label></div></div>
        <label class="field" for="aAmt">มูลค่า PO (resource): <b id="aAmtV" class="mono">฿50,000</b>
          <input id="aAmt" type="range" min="0" max="250000" step="5000" value="50000"></label>
        <label class="check" for="aTenant"><input type="checkbox" id="aTenant" checked> อยู่ใน tenant เดียวกัน</label>
        <label class="check" for="aOwn"><input type="checkbox" id="aOwn"> เป็น PO ที่ผู้ใช้นี้สร้างเอง</label>
      </div>
      <div class="verdict" id="aVerdict"></div>
    </div>
  </div>
  <p class="muted">ABAC เหมาะกับ ERP, banking, insurance, healthcare และระบบที่ business policy ซับซ้อน</p>

  <h3>6.3 ReBAC: สิทธิ์จากความสัมพันธ์</h3>
  <div class="lab" id="rebacLab">
    <div class="lab-head"><h3>ReBAC Checker (แบบ Google Zanzibar / OpenFGA)</h3><span class="eyebrow">relationship tuples → graph</span></div>
    <div class="cols">
      <div style="display:grid;gap:10px">
        <div class="eyebrow">Relationship tuples (ติ๊กออกเพื่อลบความสัมพันธ์)</div>
        <div id="rTuples" class="tuples"></div>
        <div class="eyebrow">กฎของ model</div>
        <pre class="out">project.viewer  = viewer + owner
document.viewer = viewer + parent→project.viewer</pre>
      </div>
      <div style="display:grid;gap:10px;align-content:start">
        <div class="field"><span>ถามว่า</span>
          <div class="row-btns"><select id="rUser" class="sel" aria-label="ผู้ใช้"><option>user:book</option><option>user:ann</option></select>
          <span class="mono" style="align-self:center">viewer ของ</span>
          <select id="rObj" class="sel" aria-label="สิ่งที่ถาม (object)"><option>document:D1</option><option>document:D2</option><option>project:A</option><option>project:B</option></select></div></div>
        <div class="verdict" id="rVerdict"></div>
      </div>
    </div>
  </div>
  <p class="muted">เหมาะกับแอปแบบ Google Drive, project management, social network, document management เครื่องมือ: OpenFGA, SpiceDB, Ory Keto</p>

  <h3>6.4 แบบอื่นๆ</h3>
  <div class="tbl"><table>
    <thead><tr><th>Model</th><th>หลักการ</th><th>ใครกำหนดสิทธิ์</th></tr></thead>
    <tbody>
      <tr><td><b>ACL</b></td><td>รายชื่อผู้มีสิทธิ์ติดอยู่กับ resource แต่ละตัว</td><td>ผู้ดูแล resource</td></tr>
      <tr><td><b>DAC</b></td><td>เจ้าของ resource ให้สิทธิ์คนอื่นเอง (เช่น file permission)</td><td>เจ้าของ</td></tr>
      <tr><td><b>MAC</b></td><td>label / ชั้นความลับที่ระบบบังคับ</td><td>ระบบ / นโยบายกลาง</td></tr>
      <tr><td><b>PBAC</b></td><td>ประเมินจาก policy ที่เขียนไว้</td><td>ผู้เขียน policy</td></tr>
      <tr><td><b>Capability-based</b></td><td>ถือ capability (token) ที่เปิด resource นั้นได้</td><td>ผู้ออก capability</td></tr>
      <tr><td><b>CAAC</b></td><td>บริบทและสถานการณ์ประกอบการตัดสิน</td><td>policy + context</td></tr>
    </tbody>
  </table></div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP D5 · CCSP · AWS</span></div><ul>
    <li><b>DAC</b> = เจ้าของกำหนด · <b>MAC</b> = label ที่ระบบบังคับ · <b>RBAC</b> = non-discretionary ตาม role · <b>Rule-based</b> = กฎกลาง เช่น firewall (อย่าสับสนกับ role-based)</li>
    <li>MAC models: <b>Bell-LaPadula</b> (confidentiality: no read up, no write down) · <b>Biba</b> (integrity: no read down, no write up) · <b>Clark-Wilson</b> (integrity ผ่าน well-formed transaction + SoD)</li>
    <li>หลัก: <b>least privilege</b>, <b>need to know</b>, <b>separation of duties</b>, <b>deny by default</b></li>
    <li>ช่องโหว่อันดับ 1 ของ OWASP API Top 10: <b>BOLA</b> (Broken Object Level Authorization) / <b>IDOR</b> คือแก้ ID ใน URL แล้วเห็นของคนอื่น เพราะตรวจแค่ role ไม่ตรวจว่า object เป็นของใคร</li>
    <li>AWS IAM policy evaluation: explicit <b>Deny</b> ชนะเสมอ → ต้องมี Allow จึงผ่าน → ไม่มีอะไรเลย = implicit deny</li>
  </ul></div>
</div></section>

<!-- 7 PDP -->
<section class="ch" id="pdp"><div class="wrap">
  <div class="ch-head"><span class="ch-num">7 · Centralized Authorization</span><h2>แยกการตัดสินสิทธิ์ออกจากโค้ด</h2></div>
  <p class="intro">เมื่อมี microservice หลายร้อยตัว ไม่อยากเขียน policy ซ้ำทุกที่ จึงแยกเป็น 4 บทบาท (คำศัพท์จาก XACML ที่ข้อสอบยังใช้)</p>
  <div class="tbl"><table>
    <thead><tr><th>ส่วน</th><th>ชื่อเต็ม</th><th>หน้าที่</th><th>ตัวอย่าง</th></tr></thead>
    <tbody>
      <tr><td><b>PEP</b></td><td>Policy Enforcement Point</td><td>ดัก request และบังคับใช้ผล</td><td>Backend middleware, API gateway</td></tr>
      <tr><td><b>PDP</b></td><td>Policy Decision Point</td><td>ประเมินและตัดสิน allow / deny</td><td>OPA, Cedar, OpenFGA</td></tr>
      <tr><td><b>PAP</b></td><td>Policy Administration Point</td><td>เขียนและจัดการ policy</td><td>Policy repo + CI</td></tr>
      <tr><td><b>PIP</b></td><td>Policy Information Point</td><td>ให้ข้อมูล user, resource, context</td><td>Directory, DB, HR system</td></tr>
    </tbody>
  </table></div>
  <div class="trace" data-flow="pdp"></div>
  <div class="tip"><b>สำคัญ:</b> มี policy engine กลางแล้ว domain service ก็ยังต้องบังคับใช้ผลที่จุดเข้าถึง resource อย่างถูกต้อง และใช้ deny by default</div>
</div></section>

<!-- 8 IAM -->
<section class="ch" id="iam"><div class="wrap">
  <div class="ch-head"><span class="ch-num">8 · Enterprise IAM</span><h2>จาก Auth Service ตัวเดียวสู่ IAM Platform</h2></div>
  <div class="tbl"><table>
    <thead><tr><th>Component</th><th>หน้าที่</th><th>กลุ่ม</th></tr></thead>
    <tbody>
      <tr><td>Identity Store</td><td>จัดเก็บ identity</td><td>ตัวตน</td></tr>
      <tr><td>Directory Service</td><td>โครงสร้างผู้ใช้และกลุ่ม</td><td>ตัวตน</td></tr>
      <tr><td>Credential Service</td><td>Password, passkey, MFA</td><td>ยืนยันตัวตน</td></tr>
      <tr><td>Identity Provider (IdP)</td><td>ยืนยันตัวตน ออก assertion / ID token</td><td>ยืนยันตัวตน</td></tr>
      <tr><td>Federation Broker</td><td>เชื่อม IdP ภายนอก</td><td>ยืนยันตัวตน</td></tr>
      <tr><td>Authorization Server</td><td>ออกและจัดการ access token</td><td>Token</td></tr>
      <tr><td>Session Service</td><td>Session และอุปกรณ์</td><td>Token</td></tr>
      <tr><td>Key Management</td><td>Signing key, rotation</td><td>Token</td></tr>
      <tr><td>Policy Engine</td><td>ประเมินสิทธิ์</td><td>สิทธิ์</td></tr>
      <tr><td>Entitlement Management</td><td>จัดการสิทธิ์ของผู้ใช้</td><td>สิทธิ์</td></tr>
      <tr><td>Provisioning Service</td><td>สร้าง ปรับ ปิดบัญชี (SCIM)</td><td>วงจรชีวิต</td></tr>
      <tr><td>Access Governance</td><td>ทบทวนสิทธิ์เป็นรอบ</td><td>กำกับดูแล</td></tr>
      <tr><td>PAM</td><td>บัญชีสิทธิ์สูง</td><td>กำกับดูแล</td></tr>
      <tr><td>Audit Service</td><td>หลักฐานกิจกรรม</td><td>กำกับดูแล</td></tr>
      <tr><td>Risk Engine</td><td>ประเมินความเสี่ยงของการเข้าถึง</td><td>กำกับดูแล</td></tr>
    </tbody>
  </table></div>
  <div class="tbl"><table>
    <thead><tr><th>ประเภท IAM</th><th>กลุ่มเป้าหมาย</th><th>สิ่งที่เน้น</th></tr></thead>
    <tbody>
      <tr><td>Workforce IAM</td><td>พนักงาน</td><td>SSO, MFA, JML, access review</td></tr>
      <tr><td>CIAM</td><td>ลูกค้าของธุรกิจ</td><td>สมัครง่าย, social login, consent, scale</td></tr>
      <tr><td>B2B IAM</td><td>partner และลูกค้าองค์กร</td><td>federation กับ IdP ลูกค้า, delegated admin</td></tr>
      <tr><td>Machine IAM</td><td>application, service, workload</td><td>workload identity, secret ที่อายุสั้น</td></tr>
      <tr><td>PAM</td><td>admin และบัญชีสิทธิ์สูง</td><td>JIT, vault, session recording, break-glass</td></tr>
    </tbody>
  </table></div>
  <div class="exam"><div class="eh">จุดออกสอบ <span class="certs">Security+ · CISSP D5 · CCSP · SC-300</span></div><ul>
    <li>วงจร <b>Joiner – Mover – Leaver</b> · ปัญหาที่ข้อสอบชอบ: <b>privilege creep</b> (ย้ายแผนกแล้วสิทธิ์เดิมไม่ถูกถอน) แก้ด้วย <b>access review / recertification</b></li>
    <li><b>SCIM</b> = มาตรฐาน provisioning ข้ามระบบ · deprovision ทันทีเมื่อพนักงานออก</li>
    <li>PAM: <b>just-in-time</b>, password vault + rotation, session recording, <b>break-glass account</b> สำหรับเหตุฉุกเฉิน</li>
    <li>Federation: <b>trust</b> ระหว่าง IdP กับ SP · <b>IDaaS</b> คือ IdP แบบ cloud (Entra ID, Okta)</li>
  </ul></div>
</div></section>

<!-- 9 SOLO -->
<section class="ch" id="solo"><div class="wrap">
  <div class="ch-head"><span class="ch-num">9 · Reference Architecture</span><h2>Auth Platform สำหรับ Solo Empire</h2></div>
  <p class="intro">โครงที่เสนอเป็นตัวอย่าง ไม่ได้ยืนยันว่า Solo Empire มีครบแล้ว และไม่จำเป็นต้องแยกทุกส่วนเป็น microservice ตั้งแต่วันแรก</p>
  <div class="fig">
    <svg viewBox="0 0 760 520" role="img" aria-label="Solo Empire auth reference architecture">
      <defs><marker id="sam" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--wire)"/></marker></defs>
      <g class="nd"><rect x="90" y="10" width="160" height="40" rx="8"/><text x="112" y="35">Owner Portal</text></g>
      <g class="nd"><rect x="300" y="10" width="160" height="40" rx="8"/><text x="318" y="35">Customer Apps</text></g>
      <g class="nd"><rect x="510" y="10" width="160" height="40" rx="8"/><text x="534" y="35">Mobile Apps</text></g>
      <path class="ln" d="M170 50 L330 92" marker-end="url(#sam)"/><path class="ln" d="M380 50 L380 90" marker-end="url(#sam)"/><path class="ln" d="M590 50 L430 92" marker-end="url(#sam)"/>
      <text x="390" y="76" style="font-size:12px;fill:var(--muted)">OIDC / SSO</text>
      <g class="nd hub"><rect x="40" y="94" width="680" height="96" rx="12"/><text x="58" y="118" style="font-weight:600">Central IAM Platform</text>
        <text class="s" x="58" y="142">Identity Provider · Credential Management · Token &amp; Session</text>
        <text class="s" x="58" y="160">Tenant Membership · Federation · Key Management</text>
        <text class="s" x="58" y="178">สิ่งที่ส่วนนี้ตอบ: ใคร, พิสูจน์แล้วหรือยัง, อยู่บริษัทไหน</text></g>
      <path class="ln" d="M240 190 L240 222" marker-end="url(#sam)"/><path class="ln" d="M540 190 L540 222" marker-end="url(#sam)"/>
      <g class="nd"><rect x="100" y="224" width="280" height="48" rx="8"/><text x="118" y="245">Internal Gateway</text><text class="s" x="118" y="262">workload identity / internal token</text></g>
      <g class="nd"><rect x="400" y="224" width="280" height="48" rx="8"/><text x="418" y="245">Public API</text><text class="s" x="418" y="262">API key / OAuth client credentials</text></g>
      <path class="ln" d="M240 272 L240 302" marker-end="url(#sam)"/><path class="ln" d="M540 272 L540 302" marker-end="url(#sam)"/>
      <g class="nd"><rect x="40" y="304" width="680" height="64" rx="10"/><text x="58" y="328">ERP · CRM · Finance · Commerce · Knowledge · AI Platform</text><text class="s" x="58" y="350">แต่ละ domain บังคับใช้สิทธิ์บน resource และ business rule เอง (PEP)</text></g>
      <path class="ln" d="M380 368 L380 398" marker-end="url(#sam)"/>
      <g class="nd hub"><rect x="200" y="400" width="360" height="44" rx="8"/><text x="218" y="427">Authorization Platform · RBAC + ABAC + ReBAC (PDP)</text></g>
      <g class="nd"><rect x="40" y="466" width="210" height="40" rx="8"/><text x="58" y="491">Audit Logging</text></g>
      <g class="nd"><rect x="275" y="466" width="210" height="40" rx="8"/><text x="293" y="491">Security Monitoring</text></g>
      <g class="nd"><rect x="510" y="466" width="210" height="40" rx="8"/><text x="528" y="491">Access Governance</text></g>
    </svg>
  </div>
  <div class="grid2">
    <div class="panel"><h3>แยก identity ออกจาก tenant membership</h3><pre class="out">users
  └── memberships
        ├── Tenant A → Accountant
        ├── Tenant B → Administrator
        └── Tenant C → Auditor</pre><p style="margin-top:6px">คนเดียวใช้หลายแอปและหลายบริษัทได้ โดยมี role ต่างกันในแต่ละที่</p></div>
    <div class="panel"><h3>Schema หลัก</h3><pre class="out">iam
├── identities         ├── roles
├── users              ├── permissions
├── service_accounts   ├── role_bindings
├── credentials        ├── policies
├── external_identities├── relationship_tuples
├── organizations      ├── sessions
├── memberships        ├── oauth_clients
├── api_keys           ├── refresh_tokens
└── audit_events</pre></div>
  </div>
  <div class="tbl"><table>
    <thead><tr><th>ระบบ</th><th>ความรับผิดชอบ</th></tr></thead>
    <tbody>
      <tr><td>Central IAM</td><td>ตัวตนและการยืนยันตัวตน</td></tr>
      <tr><td>Authorization Platform</td><td>ประเมิน policy และสิทธิ์</td></tr>
      <tr><td>API Gateway</td><td>ตรวจการเข้าถึงเบื้องต้นและ routing</td></tr>
      <tr><td>Domain Service</td><td>ตรวจสิทธิ์บน resource และ business rule</td></tr>
      <tr><td>Database</td><td>บังคับ tenant isolation (เช่น row-level security) และ data constraint</td></tr>
      <tr><td>Audit Platform</td><td>บันทึกกิจกรรมข้ามระบบ</td></tr>
    </tbody>
  </table></div>
</div></section>

<!-- 10 ROADMAP -->
<section class="ch" id="roadmap"><div class="wrap">
  <div class="ch-head"><span class="ch-num">10 · Roadmap</span><h2>เรียน Auth Engineering เชิงลึก 20 บท</h2></div>
  <p class="intro">Auth แยกเป็นหลักสูตรของตัวเองได้เลย ลำดับนี้ไล่จากพื้นฐานไปถึงออกแบบ IAM platform ทั้งระบบ ทุกบทอยู่ในหน้าแรก บทที่ยังไม่เปิดจะพากลับมาหัวข้อเดียวกันในบทนี้ก่อน</p>
  <ol class="roadmap">
    <li><a href="#map"><b>01</b>Identity, Principal, Subject และ Credential</a></li>
    <li><a href="#password"><b>02</b>Password, Hashing, Encryption และ Digital Signature</a></li>
    <li><a href="#session"><b>03</b>HTTP, Cookie, Session, CSRF และ XSS</a></li>
    <li><a href="#jwt"><b>04</b>JWT, JWS, JWE, JWKS และ Key Rotation</a></li>
    <li><a href="#refresh"><b>05</b>Access Token, Refresh Token และ Revocation</a></li>
    <li><a href="#oauth"><b>06</b>OAuth 2.0 และ Grant Types ทุกแบบ</a></li>
    <li><a href="#oidc"><b>07</b>OpenID Connect และ SSO</a></li>
    <li><a href="#saml"><b>08</b>SAML, LDAP, Active Directory และ Kerberos</a></li>
    <li><a href="#passkey"><b>09</b>OTP, MFA, FIDO2, WebAuthn และ Passkey</a></li>
    <li><a href="#authz"><b>10</b>RBAC, ABAC, ReBAC และ ACL</a></li>
    <li><a href="#pdp"><b>11</b>Policy Engine, PDP, PEP, PAP และ PIP</a></li>
    <li class="open"><a href="/learn/12-machine-identity"><b>12</b>API Key, HMAC, mTLS และ Workload Identity <span class="chip ok">เปิดแล้ว</span></a></li>
    <li><a href="#solo"><b>13</b>Multi-tenant IAM Architecture</a></li>
    <li><a href="#saml"><b>14</b>Identity Federation และ Identity Brokering</a></li>
    <li><a href="#iam"><b>15</b>SCIM, Provisioning และ Identity Lifecycle</a></li>
    <li><a href="#iam"><b>16</b>Privileged Access Management และ Governance</a></li>
    <li><span><b>17</b>Zero Trust Architecture</span></li>
    <li><span><b>18</b>Auth Threat Modeling และ Security Testing</span></li>
    <li><span><b>19</b>High Availability, Scaling และ Disaster Recovery</span></li>
    <li><a href="#solo"><b>20</b>Enterprise IAM Platform — System Design</a></li>
  </ol>
</div></section>

<!-- EXAM -->
<section class="ch" id="exam"><div class="wrap">
  <div class="ch-head"><span class="ch-num">★ · สรุปสอบ</span><h2>ถ้าโจทย์บอกว่า…</h2></div>
  <div class="tbl"><table>
    <thead><tr><th>ถ้าโจทย์บอกว่า…</th><th>ตอบ</th></tr></thead>
    <tbody>
      <tr><td>พนักงานใช้บัญชีบริษัทเข้า SaaS หลายตัว login ครั้งเดียว</td><td>SSO ด้วย SAML หรือ OIDC (federation)</td></tr>
      <tr><td>แอปต้องอ่านข้อมูลผู้ใช้จากบริการอื่นโดยไม่รู้ password</td><td>OAuth 2.0 Authorization Code + PKCE</td></tr>
      <tr><td>ต้องรู้ว่าใคร login ในแอป mobile สมัยใหม่</td><td>OIDC (ID Token)</td></tr>
      <tr><td>MFA ที่กัน phishing ได้</td><td>FIDO2 / WebAuthn / passkey</td></tr>
      <tr><td>Logout แล้วต้องตัดสิทธิ์ทันที</td><td>Stateful session หรือ opaque token + introspection</td></tr>
      <tr><td>Microservice หลายตัวต้องตรวจ token เองโดยไม่ถาม auth server</td><td>JWT ที่เซ็นแล้ว + JWKS</td></tr>
      <tr><td>Refresh token อาจถูกขโมย</td><td>Rotation + reuse detection หรือ sender-constrained token</td></tr>
      <tr><td>สิทธิ์ขึ้นกับวงเงิน สาขา เวลา</td><td>ABAC</td></tr>
      <tr><td>คนที่แชร์ folder ได้ต้องเห็นไฟล์ข้างใน</td><td>ReBAC</td></tr>
      <tr><td>ระบบทหารที่มีชั้นความลับ เจ้าของเปลี่ยนสิทธิ์เองไม่ได้</td><td>MAC</td></tr>
      <tr><td>พนักงานย้ายแผนกแล้วสิทธิ์เดิมยังอยู่</td><td>Privilege creep → access review</td></tr>
      <tr><td>แก้เลข ID ใน URL แล้วเห็นใบแจ้งหนี้คนอื่น</td><td>IDOR / BOLA → ตรวจ object-level authorization</td></tr>
    </tbody>
  </table></div>
</div></section>

<!-- QUIZ -->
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

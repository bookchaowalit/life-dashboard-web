/* Chapter 00 step data and quiz. Tested by tests/data.test.mjs */
export const FLOWS = {
password:{title:"Password: สมัครแล้ว login จนได้ session",
 actors:[{id:"u",l:"Browser"},{id:"auth",l:"Auth Service",s:"rate limit · verify"},{id:"db",l:"User DB",s:"password_hash"},{id:"rl",l:"Rate Limiter",s:"Redis"}],
 steps:[
  {f:"u",t:"auth",k:"key",lb:"POST /register (HTTPS)",ti:"สมัครสมาชิก",b:"Password วิ่งผ่าน TLS ไปถึง server ในรูปที่อ่านได้ ช่วงนี้ห้าม log body เด็ดขาด",code:`POST /register
{ "email": "book@example.com", "password": "••••••••" }`},
  {f:"auth",t:"auth",k:"key",lb:"Argon2id(password, salt)",ti:"สร้าง password hash",b:"ใช้ฟังก์ชันที่ออกแบบมาให้ช้าและกิน memory เพื่อให้เดาแบบ offline แพง salt สุ่มใหม่ทุกบัญชีและถูกฝังอยู่ในสตริงผลลัพธ์",code:`$argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>
         │      │                 │      └ ผลลัพธ์
         │      │                 └ salt สุ่มต่อบัญชี
         │      └ พารามิเตอร์ (memory, time, parallelism)
         └ อัลกอริทึม`,tip:"ห้ามใช้ MD5/SHA-1/SHA-256 ตรงๆ เพราะเร็วเกินไป GPU เดาได้หลายพันล้านครั้งต่อวินาที"},
  {f:"auth",t:"db",k:"wire",lb:"INSERT users (password_hash)",ti:"เก็บ hash ไม่ใช่ password",code:`id                  user_001
email               book@example.com
password_hash       $argon2id$...
status              active
password_changed_at 2026-12-19T10:00Z`},
  {f:"u",t:"auth",k:"key",lb:"POST /login",ti:"Login",b:"ผู้ใช้ส่ง email + password มาอีกครั้ง"},
  {f:"auth",t:"rl",k:"wire",lb:"INCR ip + account",ti:"จำกัดการลอง",b:"นับทั้งต่อ IP และต่อบัญชี กัน brute force กับ credential stuffing (เอา password ที่รั่วจากเว็บอื่นมาลอง) และ password spraying (ลอง password ยอดนิยมกับหลายบัญชี)",checks:["เกินเกณฑ์: หน่วงเวลา / CAPTCHA / ล็อกชั่วคราว","ตอบข้อความเดียวกันทั้ง 'ไม่มีบัญชี' และ 'รหัสผิด' กัน user enumeration"]},
  {f:"auth",t:"db",k:"wire",lb:"SELECT by email",ti:"หาบัญชี",b:"ถ้าไม่เจอบัญชี ยังควรรัน verify กับ hash หลอกหนึ่งครั้ง เพื่อให้เวลาตอบเท่ากัน"},
  {f:"auth",t:"auth",k:"ok",lb:"argon2.verify(hash, password)",ti:"ตรวจ password",b:"ฟังก์ชัน verify อ่าน salt และพารามิเตอร์จาก hash เดิม คำนวณซ้ำแล้วเทียบแบบ constant-time"},
  {f:"auth",t:"auth",k:"ok",lb:"MFA? → step 2",ti:"ถ้าเปิด MFA",b:"ยังไม่ออก session เต็ม ออกแค่สถานะ 'ผ่านปัจจัยแรก' แล้วรอปัจจัยที่สอง"},
  {f:"auth",t:"u",k:"ok",rep:1,lb:"Set-Cookie: session (ใหม่)",ti:"ออก session",b:"ออก session ID ใหม่ทุกครั้งที่ login สำเร็จ กัน session fixation"}
 ]},
otp:{title:"Email OTP: challenge, ส่งรหัส, ตรวจ, ใช้ครั้งเดียว",
 actors:[{id:"u",l:"User"},{id:"auth",l:"Auth Service"},{id:"db",l:"auth_challenges"},{id:"mail",l:"Email / SMS"}],
 steps:[
  {f:"u",t:"auth",k:"wire",lb:"POST /otp/request",ti:"ขอรหัส",code:`{ "email": "book@example.com", "purpose": "login" }`},
  {f:"auth",t:"auth",k:"key",lb:"code = random 6 หลัก",ti:"สร้างรหัสด้วยตัวสุ่มที่ปลอดภัย",b:"ใช้ CSPRNG ไม่ใช่ Math.random และจำกัดการขอซ้ำต่อบัญชี"},
  {f:"auth",t:"db",k:"wire",lb:"INSERT challenge (code_digest)",ti:"เก็บ digest ไม่ใช่รหัสจริง",code:`auth_challenges
├── id            ch_01
├── user_id       user_001
├── purpose       login         ← แยก login / reset / transaction
├── code_digest   HMAC(server_key, "483920")
├── expires_at    now + 5 min
├── attempt_count 0
├── consumed_at   null
└── created_at`},
  {f:"auth",t:"mail",k:"key",lb:"ส่ง 483920",ti:"ส่งรหัสไปช่องทางที่ผูกไว้",b:"รหัสเดินทางนอกระบบเรา SMS เสี่ยง SIM swap และถูกดักได้"},
  {f:"u",t:"auth",k:"wire",lb:"POST /otp/verify 483920",ti:"ผู้ใช้กรอกรหัส"},
  {f:"auth",t:"db",k:"ok",lb:"ตรวจ + consumed_at = now",ti:"ตรวจและทำให้ใช้ไม่ได้อีก",checks:["purpose ตรง","ยังไม่หมดอายุ","attempt_count < 5 (ผิดเพิ่มนับ)","digest ตรงแบบ constant-time","consumed_at ว่าง แล้วตั้งค่าในคำสั่งเดียวกัน"]},
  {f:"auth",t:"u",k:"ok",rep:1,lb:"session / ผ่านปัจจัยที่สอง",ti:"ผ่าน"}
 ]},
magic:{title:"Magic Link: login ด้วยลิงก์ในอีเมล",
 actors:[{id:"u",l:"User"},{id:"auth",l:"Auth Service"},{id:"mail",l:"Email Service"}],
 steps:[
  {f:"u",t:"auth",k:"wire",lb:"POST /magic-link",ti:"ขอลิงก์"},
  {f:"auth",t:"auth",k:"key",lb:"token 256 bit, เก็บ hash",ti:"สร้าง one-time token",b:"สุ่มอย่างน้อย 128 bit เก็บเฉพาะ hash อายุสั้น (เช่น 10 นาที) และใช้ได้ครั้งเดียว"},
  {f:"auth",t:"mail",k:"key",lb:"https://app/login?t=…",ti:"ส่งลิงก์",tip:"ลิงก์อาจถูก scanner ของอีเมลกดเปิดก่อน ให้หน้า GET แสดงปุ่มยืนยันแล้วค่อย POST"},
  {f:"u",t:"auth",k:"wire",lb:"เปิดลิงก์ → POST confirm",ti:"ผู้ใช้กดลิงก์"},
  {f:"auth",t:"u",k:"ok",rep:1,lb:"ตรวจ hash + consume → session",ti:"ออก session",checks:["hash ตรง","ไม่หมดอายุ","ยังไม่ถูกใช้"]}
 ]},
passkey:{title:"Passkey / WebAuthn: ลงทะเบียน แล้ว login",
 actors:[{id:"a",l:"Authenticator",s:"device / provider"},{id:"b",l:"Browser",s:"navigator.credentials"},{id:"rp",l:"Relying Party",s:"Auth Server"},{id:"db",l:"Credential DB",s:"public keys"}],
 steps:[
  {f:"rp",t:"b",k:"wire",lb:"options: challenge, rp.id, user",ti:"เริ่มลงทะเบียน",code:`{ "challenge": "random 32 bytes",
  "rp": { "id": "erp.example.com", "name": "ERP" },
  "user": { "id": "user_001", "name": "book" },
  "pubKeyCredParams": [{ "type":"public-key","alg":-7 }] }`},
  {f:"b",t:"a",k:"wire",lb:"create() + origin",ti:"Browser ใส่ origin ให้เอง",b:"Browser ผูกคำขอกับ origin จริงของหน้าเว็บ เว็บปลอมจึงขอ key ของ erp.example.com ไม่ได้"},
  {f:"a",t:"a",k:"key",lb:"ปลดล็อก + gen key pair",ti:"สร้าง key pair",b:"ผู้ใช้ปลดล็อกด้วย Face ID / Touch ID / PIN ข้อมูลชีวภาพอยู่ในเครื่อง ไม่ส่งไป server",chips:[["key","Private key อยู่กับ authenticator"]]},
  {f:"a",t:"rp",k:"wire",rep:1,lb:"attestation: credentialId + public key",ti:"ส่ง public key กลับ"},
  {f:"rp",t:"db",k:"wire",lb:"เก็บ public key + sign count",ti:"ลงทะเบียนเสร็จ",code:`credentials
├── credential_id
├── user_id       user_001
├── public_key    (COSE)
├── sign_count    0
└── transports    ["internal","hybrid"]`},
  {f:"rp",t:"b",k:"wire",lb:"login: challenge ใหม่",ti:"เริ่ม login",b:"challenge สุ่มใหม่ทุกครั้ง กัน replay"},
  {f:"a",t:"a",k:"key",lb:"sign(clientData + authData)",ti:"Authenticator เซ็น",b:"เซ็นข้อมูลที่มี challenge, origin และ rpIdHash"},
  {f:"a",t:"rp",k:"key",rep:1,lb:"assertion: signature",ti:"ส่งลายเซ็น"},
  {f:"rp",t:"rp",k:"ok",lb:"verify ด้วย public key",ti:"Server ตรวจ",checks:["challenge ตรงกับที่ออก","origin / rpIdHash ตรงกับโดเมนเรา","user present / verified flag","signature ถูกด้วย public key ที่เก็บไว้","sign_count เพิ่มขึ้น (ถ้า authenticator ใช้)"]},
  {f:"rp",t:"b",k:"ok",rep:1,lb:"session",ti:"ออก session"}
 ]},
session:{title:"Stateful Session: cookie ไป, session store ตอบ",
 actors:[{id:"b",l:"Browser",s:"cookie jar"},{id:"lb",l:"Load Balancer"},{id:"api",l:"Backend #2"},{id:"r",l:"Redis",s:"session store"}],
 steps:[
  {f:"b",t:"lb",k:"wire",lb:"GET /invoices  Cookie: sid=abc123",ti:"Browser แนบ cookie อัตโนมัติ",code:`Set-Cookie: __Host-sid=abc123; Path=/; Secure; HttpOnly; SameSite=Lax`,checks:["HttpOnly: JavaScript อ่านไม่ได้ ลดผลของ XSS","Secure: ส่งเฉพาะ HTTPS","SameSite: ลด CSRF","__Host- prefix: ห้ามตั้ง Domain และต้อง Secure"]},
  {f:"lb",t:"api",k:"wire",lb:"ส่งไป instance ไหนก็ได้",ti:"ไม่ต้องใช้ sticky session",b:"เพราะทุก instance อ่าน session จากที่เดียวกัน"},
  {f:"api",t:"r",k:"wire",lb:"GET session:abc123",ti:"หา session"},
  {f:"r",t:"api",k:"ok",rep:1,lb:"user_001, tenant company_001",ti:"ได้ข้อมูลจริง",code:`{ "session_id": "abc123",
  "user_id": "user_001",
  "tenant_id": "company_001",
  "authenticated": true,
  "expires_at": "..." }`},
  {f:"api",t:"r",k:"wire",lb:"EXPIRE (idle timeout)",ti:"ต่ออายุแบบ sliding",b:"มีทั้ง idle timeout (ไม่ใช้งาน) และ absolute timeout (นานสุดไม่ว่าจะใช้งานแค่ไหน)"},
  {f:"api",t:"b",k:"ok",rep:1,lb:"200 OK",ti:"ตอบ"},
  {f:"b",t:"api",k:"wire",lb:"POST /logout",ti:"Logout"},
  {f:"api",t:"r",k:"bad",lb:"DEL session:abc123",ti:"ยกเลิกได้ทันที",b:"ข้อดีใหญ่ของ stateful session: ลบใน store แล้ว request ถัดไปตกทันที"}
 ]},
jwt:{title:"JWT: Auth Server เซ็น, API ตรวจเองด้วย public key",
 actors:[{id:"as",l:"Auth Server",s:"private key"},{id:"c",l:"Client"},{id:"api",l:"ERP API",s:"aud=erp-api"},{id:"jwks",l:"/jwks",s:"public keys"}],
 steps:[
  {f:"as",t:"c",k:"key",lb:"access_token (JWS, ES256)",ti:"ออก token ที่เซ็นแล้ว",code:`eyJhbGciOiJFUzI1NiIsImtpZCI6ImsxIn0   ← header (base64url)
.eyJzdWIiOiJ1c2VyXzAwMSIsImF1ZCI6…        ← payload (อ่านได้!)
.MEUCIQDl…                                ← signature`},
  {f:"c",t:"api",k:"wire",lb:"Authorization: Bearer eyJ…",ti:"เรียก API",b:"Bearer = ใครถือก็ใช้ได้ ต้องส่งผ่าน TLS และเก็บให้ดี"},
  {f:"api",t:"jwks",k:"wire",lb:"GET /jwks (cache)",ti:"ดึง public key ตาม kid",b:"Cache ไว้ ดึงใหม่เมื่อเจอ kid ที่ไม่รู้จัก รองรับการหมุน key"},
  {f:"api",t:"api",k:"ok",lb:"verify sig + claims",ti:"ตรวจ ไม่ใช่แค่ decode",checks:["alg อยู่ใน allowlist (ES256) ห้ามรับ none","signature ถูกด้วย key ของ kid","iss = https://auth.example.com","aud มี erp-api","exp ยังไม่ถึง, nbf ผ่านแล้ว","scope / tenant ตรงกับสิ่งที่ขอ"]},
  {f:"api",t:"c",k:"ok",rep:1,lb:"200 OK (ไม่ได้ถาม Auth Server)",ti:"ตอบโดยไม่ต้องเรียก Auth Server",tip:"ข้อเสียคือ revoke ทันทีไม่ได้ ถ้าไม่มี denylist ตาม jti หรือ exp สั้นๆ"}
 ]},
opaque:{title:"Opaque Token + Introspection",
 actors:[{id:"c",l:"Client"},{id:"api",l:"Resource API"},{id:"as",l:"Authorization Server",s:"token store"}],
 steps:[
  {f:"c",t:"api",k:"wire",lb:"Bearer 7eR4sUz8kJ2m…",ti:"Token ไม่มีความหมายในตัว",b:"เป็นแค่ค่าสุ่ม API อ่าน claims เองไม่ได้"},
  {f:"api",t:"as",k:"wire",lb:"POST /introspect token=…",ti:"ถาม Authorization Server (RFC 7662)",b:"API ต้องยืนยันตัวเองกับ /introspect ด้วย"},
  {f:"as",t:"api",k:"ok",rep:1,lb:"active, sub, scope, exp",ti:"ได้คำตอบสด",code:`{ "active": true,
  "sub": "user_001",
  "client_id": "erp-web",
  "scope": "invoice:read",
  "exp": 1797600900 }`},
  {f:"api",t:"c",k:"ok",rep:1,lb:"200 OK",ti:"ตอบ",tip:"Revoke ได้ทันทีถ้าไม่ cache คำตอบ แลกกับ latency ต่อ request"}
 ]},
refresh:{title:"Refresh Token Rotation + Reuse Detection",
 actors:[{id:"c",l:"Client"},{id:"as",l:"Auth Server"},{id:"db",l:"refresh_tokens",s:"family"},{id:"x",l:"ผู้โจมตี",s:"ขโมย RT1"}],
 steps:[
  {f:"c",t:"as",k:"key",lb:"refresh_token=RT1",ti:"Access token หมดอายุ (15 นาที)"},
  {f:"as",t:"db",k:"wire",lb:"RT1 valid? mark used",ti:"ตรวจและใช้ทิ้ง",b:"RT1 ต้องยังไม่ถูกใช้ ไม่หมดอายุ และ session ต้นทางยังอยู่"},
  {f:"as",t:"c",k:"key",rep:1,lb:"AT2 + RT2 (family F1)",ti:"ออกคู่ใหม่",b:"Refresh token ตัวใหม่ทุกครั้ง ตัวเก่าใช้ไม่ได้แล้ว"},
  {f:"x",t:"as",k:"bad",lb:"refresh_token=RT1 (ซ้ำ)",ti:"มีคนใช้ RT1 อีกครั้ง",b:"RT1 ถูกใช้ไปแล้ว แปลว่ามีคนถือสำเนา ไม่รู้ว่าใครเป็นตัวจริง"},
  {f:"as",t:"db",k:"bad",lb:"revoke family F1 ทั้งสาย",ti:"Reuse detection",b:"ยกเลิกทุก token ในสายเดียวกัน (RT2 ด้วย) บังคับให้ login ใหม่"},
  {f:"as",t:"x",k:"bad",rep:1,lb:"400 invalid_grant",ti:"ผู้โจมตีตก และตัวจริงก็ต้อง login ใหม่"}
 ]},
pkce:{title:"OAuth 2.0 Authorization Code + PKCE",
 actors:[{id:"u",l:"User / Browser"},{id:"c",l:"Client App",s:"ERP web"},{id:"as",l:"Authorization Server"},{id:"rs",l:"Resource Server",s:"Calendar API"}],
 steps:[
  {f:"c",t:"c",k:"key",lb:"code_verifier → S256 → challenge",ti:"สร้าง PKCE",code:`code_verifier  = random 43–128 chars (เก็บไว้กับ client)
code_challenge = BASE64URL(SHA256(code_verifier))
state          = random (กัน CSRF)`},
  {f:"c",t:"u",k:"wire",lb:"302 → /authorize?…",ti:"ส่งผู้ใช้ไป Authorization Server",code:`GET /authorize?response_type=code
  &client_id=erp-web
  &redirect_uri=https://erp.example.com/callback
  &scope=calendar.read
  &state=xyz
  &code_challenge=E9Melhoa…&code_challenge_method=S256`},
  {f:"u",t:"as",k:"key",lb:"login + consent",ti:"ผู้ใช้ login และยินยอม",b:"Password อยู่ระหว่างผู้ใช้กับ Authorization Server เท่านั้น client ไม่เคยเห็น"},
  {f:"as",t:"u",k:"wire",rep:1,lb:"302 → callback?code=…&state=xyz",ti:"ได้ authorization code",b:"Code อายุสั้นมากและใช้ได้ครั้งเดียว"},
  {f:"u",t:"c",k:"wire",lb:"code + state",ti:"กลับมาที่ client",checks:["state ตรงกับที่ส่งไป","redirect_uri ต้องตรงทุกตัวอักษร"]},
  {f:"c",t:"as",k:"key",lb:"POST /token code + code_verifier",ti:"แลก code เป็น token",b:"Server คำนวณ SHA256(code_verifier) แล้วเทียบกับ challenge คนที่ขโมยแค่ code ไปจึงแลกไม่ได้"},
  {f:"as",t:"c",k:"key",rep:1,lb:"access_token + refresh_token",ti:"ได้ token",code:`{ "access_token": "…", "token_type": "Bearer",
  "expires_in": 900, "refresh_token": "…",
  "scope": "calendar.read" }`},
  {f:"c",t:"rs",k:"wire",lb:"Bearer access_token",ti:"เรียก API ด้วยสิทธิ์ที่ได้รับ"},
  {f:"rs",t:"c",k:"ok",rep:1,lb:"200 events",ti:"ได้ข้อมูลเฉพาะ scope ที่ขอ"}
 ]},
clientcred:{title:"OAuth Client Credentials: service ขอ token ให้ตัวเอง",
 actors:[{id:"s",l:"Billing Service"},{id:"as",l:"Authorization Server"},{id:"api",l:"Finance API"}],
 steps:[
  {f:"s",t:"as",k:"key",lb:"POST /token grant_type=client_credentials",ti:"ขอ token ด้วยตัวตนของ service",b:"ยืนยัน client ด้วย client secret, private_key_jwt หรือ mTLS (แบบหลังสองแบบแข็งแรงกว่า)",code:`POST /token
grant_type=client_credentials
&scope=ledger:write
&client_assertion_type=urn:ietf:params:oauth:client-assertion-type:jwt-bearer
&client_assertion=eyJ…   (เซ็นด้วย private key ของ billing)`},
  {f:"as",t:"s",k:"key",rep:1,lb:"access_token (5–15 นาที)",ti:"ได้ token อายุสั้น",b:"ไม่มี refresh token เพราะขอใหม่ได้ทุกเมื่อ"},
  {f:"s",t:"api",k:"wire",lb:"Bearer … (sub=billing-service)",ti:"เรียก API"},
  {f:"api",t:"s",k:"ok",rep:1,lb:"201 Created",ti:"Finance ตรวจ aud และ scope แล้วทำงาน"}
 ]},
saml:{title:"SAML 2.0 SP-initiated SSO",
 actors:[{id:"u",l:"Employee",s:"browser"},{id:"sp",l:"ERP SaaS",s:"Service Provider"},{id:"idp",l:"Corporate IdP",s:"Login + MFA"}],
 steps:[
  {f:"u",t:"sp",k:"wire",lb:"GET /app",ti:"เปิด ERP",b:"SP ดูจาก email domain หรือ subdomain ว่าบริษัทนี้ใช้ IdP ไหน"},
  {f:"sp",t:"u",k:"wire",rep:1,lb:"redirect + AuthnRequest",ti:"ส่งผู้ใช้ไป IdP (HTTP-Redirect binding)"},
  {f:"u",t:"idp",k:"key",lb:"login + MFA",ti:"ยืนยันตัวตนที่ IdP ของบริษัท"},
  {f:"idp",t:"u",k:"key",rep:1,lb:"auto-POST SAMLResponse (signed)",ti:"IdP ออก assertion ที่เซ็นแล้ว (HTTP-POST binding)",code:`<saml:Assertion ID="_a1" IssueInstant="…">
  <saml:Issuer>https://idp.customer.com</saml:Issuer>
  <ds:Signature>…</ds:Signature>
  <saml:Subject><saml:NameID>book@customer.com</saml:NameID></saml:Subject>
  <saml:Conditions NotOnOrAfter="…">
    <saml:AudienceRestriction><saml:Audience>https://erp.saas.com</saml:Audience></saml:AudienceRestriction>
  </saml:Conditions>
  <saml:AttributeStatement> department, groups … </saml:AttributeStatement>
</saml:Assertion>`},
  {f:"u",t:"sp",k:"key",lb:"POST /acs SAMLResponse",ti:"ส่ง assertion ให้ SP"},
  {f:"sp",t:"sp",k:"ok",lb:"ตรวจลายเซ็น + เงื่อนไข",ti:"SP ตรวจ",checks:["ลายเซ็นด้วย cert ของ IdP ที่ลงทะเบียนไว้ (และตรวจว่าส่วนที่เซ็นคือส่วนที่อ่านจริง)","Audience = เรา","NotOnOrAfter ยังไม่ถึง","InResponseTo ตรงกับ request","Assertion ID ไม่เคยใช้"]},
  {f:"sp",t:"u",k:"ok",rep:1,lb:"local session",ti:"ออก session ของ ERP เอง"}
 ]},
ldap:{title:"LDAP Bind: ตรวจ password กับ directory",
 actors:[{id:"app",l:"Application"},{id:"ldap",l:"LDAP Directory",s:"AD / OpenLDAP"}],
 steps:[
  {f:"app",t:"ldap",k:"wire",lb:"bind (service account)",ti:"ต่อด้วยบัญชีของแอปเอง",b:"ใช้ LDAPS (636) หรือ StartTLS เสมอ"},
  {f:"app",t:"ldap",k:"wire",lb:"search (mail=book@…)",ti:"หา DN ของผู้ใช้",tip:"Escape ค่าที่ผู้ใช้กรอกก่อนใส่ filter กัน LDAP injection เช่น *)(uid=*"},
  {f:"ldap",t:"app",k:"wire",rep:1,lb:"uid=book,ou=finance,dc=co",ti:"ได้ DN"},
  {f:"app",t:"ldap",k:"key",lb:"bind (DN, password)",ti:"bind ด้วย password ของผู้ใช้",b:"Directory ตรวจ password ให้ แอปไม่ได้เก็บ hash เอง",tip:"ระวัง password ว่าง: LDAP ถือเป็น unauthenticated bind ที่สำเร็จได้"},
  {f:"ldap",t:"app",k:"ok",rep:1,lb:"success + memberOf",ti:"ผ่าน แล้วอ่านกลุ่ม"},
  {f:"app",t:"app",k:"ok",lb:"สร้าง session ของแอป",ti:"LDAP ไม่ใช่ SSO",b:"ทุกแอปยังต้องรับ password เอง ต่างจาก OIDC/SAML ที่ password อยู่ที่ IdP ที่เดียว"}
 ]},
pdp:{title:"PEP ถาม PDP: Book อนุมัติ INV-001 ได้ไหม",
 actors:[{id:"u",l:"Book"},{id:"pep",l:"Finance Service",s:"PEP"},{id:"pdp",l:"Policy Engine",s:"PDP"},{id:"pip",l:"PIP",s:"user · resource data"},{id:"pap",l:"PAP",s:"policy admin"}],
 steps:[
  {f:"pap",t:"pdp",k:"wire",lb:"publish invoice-approval-policy",ti:"นโยบายถูกเขียนและ deploy แยกจากโค้ด",code:`allow if
  subject.role == "finance_manager"
  and resource.tenant_id == subject.tenant_id
  and resource.amount <= 100000
  and resource.created_by != subject.id`},
  {f:"u",t:"pep",k:"wire",lb:"POST /invoices/INV-001/approve",ti:"Book กดอนุมัติ"},
  {f:"pep",t:"pdp",k:"wire",lb:"decision request",ti:"PEP ส่งคำถาม",code:`{ "subject":  { "id": "user_001", "role": "finance_manager" },
  "action":   "invoice.approve",
  "resource": { "id": "INV-001", "tenant_id": "company_001", "amount": 75000 } }`},
  {f:"pdp",t:"pip",k:"wire",lb:"เติม attribute ที่ขาด",ti:"PDP ดึงข้อมูลเพิ่ม",b:"เช่น tenant ของ user, ผู้สร้าง invoice"},
  {f:"pdp",t:"pep",k:"ok",rep:1,lb:"allowed: true",ti:"ได้คำตัดสิน",code:`{ "allowed": true, "policy_id": "invoice-approval-policy" }`},
  {f:"pep",t:"pep",k:"ok",lb:"บังคับใช้ + audit",ti:"PEP ทำตามคำตัดสิน",b:"PDP ล่มหรือตอบไม่ทัน = deny (fail closed) และบันทึก decision log ทุกครั้ง"},
  {f:"pep",t:"u",k:"ok",rep:1,lb:"200 approved",ti:"สำเร็จ"}
 ]}
};

export const QUIZ=[
 ["ข้อใดเป็นหน้าที่ของ Authorization ไม่ใช่ Authentication",["ตรวจ password","ตรวจ OTP","ตัดสินว่า Book อนุมัติ PO ได้ไหม","ตรวจ passkey signature"],2,"Authentication ตอบว่าเป็นใคร Authorization ตอบว่าทำอะไรได้"],
 ["วิธีเก็บ password ที่ถูกต้องคือข้อใด",["SHA-256 ครั้งเดียว","เข้ารหัส AES แล้วเก็บ key ไว้ข้างๆ","Argon2id พร้อม salt ต่อบัญชี","Base64"],2,"ต้องใช้ฟังก์ชันที่ช้าและกิน memory โดยตั้งใจ SHA-256 เร็วเกินไป AES ถอดกลับได้ Base64 ไม่ใช่ crypto"],
 ["Password + PIN เป็น MFA หรือไม่",["เป็น เพราะมีสองอย่าง","ไม่เป็น เพราะเป็นปัจจัยประเภทเดียวกัน (something you know)","เป็น ถ้า PIN ยาว 6 หลัก","ขึ้นกับระบบ"],1,"MFA ต้องมาจากคนละประเภท: รู้ / มี / เป็น"],
 ["ทำไม passkey จึงกัน phishing ได้",["เพราะใช้ลายนิ้วมือ","เพราะลายเซ็นผูกกับ origin/rpId ของเว็บจริง เว็บปลอมขอไม่ได้","เพราะยาวกว่า password","เพราะส่งผ่าน SMS"],1,"Browser ใส่ origin ลงในข้อมูลที่ถูกเซ็น และ authenticator ใช้ key ตาม rpId"],
 ["Cookie flag ใดทำให้ JavaScript อ่าน session cookie ไม่ได้",["Secure","SameSite","HttpOnly","Domain"],2,"HttpOnly ลดผลของ XSS ที่จะขโมย cookie"],
 ["ป้องกัน session fixation ด้วยอะไร",["ใช้ JWT แทน","ออก session ID ใหม่หลัง login สำเร็จ","ตั้ง SameSite=None","เพิ่มอายุ session"],1,"ผู้โจมตีฝัง session ID ที่ตัวเองรู้ไว้ก่อน ถ้าเปลี่ยนหลัง login ค่านั้นก็ไร้ประโยชน์"],
 ["Payload ของ JWT แบบ JWS เป็นอย่างไร",["เข้ารหัสแล้ว อ่านไม่ได้","อ่านได้ (base64url) แต่แก้แล้วลายเซ็นไม่ผ่าน","ซ่อนด้วย hash","อ่านได้เฉพาะ server"],1,"JWS ให้ integrity ไม่ใช่ confidentiality ถ้าต้องการซ่อนต้องใช้ JWE"],
 ["API รับ JWT ที่ header เป็น alg:none ควรทำอย่างไร",["ยอมรับถ้า claims ถูก","ปฏิเสธเสมอ ตรวจ alg จาก allowlist","ลองใช้ HS256 แทน","decode แล้วใช้ต่อ"],1,"การโจมตี alg none และ algorithm confusion ป้องกันด้วยการกำหนด alg ที่ยอมรับฝั่ง server"],
 ["Opaque token ต่างจาก JWT อย่างไรเรื่อง revoke",["revoke ไม่ได้เลย","revoke ได้ทันทีเพราะ API ถาม Authorization Server ทุกครั้ง (ถ้าไม่ cache)","revoke ได้เฉพาะตอน logout","เหมือนกัน"],1,"Introspection ได้สถานะสด แลกกับ latency"],
 ["Refresh token ตัวเก่าถูกใช้ซ้ำหลัง rotation ควรทำอย่างไร",["ออกคู่ใหม่ให้","ยกเลิก token ทั้งสาย (family) และให้ login ใหม่","เพิกเฉย","ล็อกบัญชีถาวร"],1,"แปลว่ามีคนถือสำเนา ไม่รู้ว่าใครเป็นตัวจริง จึงตัดทั้งสาย"],
 ["OAuth 2.0 คืออะไร",["Authentication protocol","Authorization framework สำหรับมอบสิทธิ์เข้าถึง","Password hashing","Directory protocol"],1,"OAuth มอบสิทธิ์ ส่วนการบอกว่าใคร login คือ OIDC ที่สร้างบน OAuth"],
 ["PKCE ป้องกันอะไร",["XSS","การขโมย authorization code ไปแลก token","SQL injection","DDoS"],1,"คนที่ได้ code ไปโดยไม่มี code_verifier แลก token ไม่ได้"],
 ["พารามิเตอร์ state ใน OAuth ใช้ทำอะไร",["เก็บ token","กัน CSRF ใน redirect กลับ","ระบุ scope","เข้ารหัส code"],1,"Client ตรวจว่า state ที่กลับมาตรงกับที่ส่งไป"],
 ["Grant ใดไม่ควรใช้กับระบบใหม่",["Authorization Code + PKCE","Client Credentials","Implicit และ Resource Owner Password Credentials","Device Authorization"],2,"ทั้งสองถูกถอดออกใน OAuth 2.1 / Security BCP"],
 ["ID Token ใน OIDC มีไว้ให้ใคร",["Resource API ใช้ตรวจสิทธิ์","Client ใช้รู้ว่าใคร login","ใช้แทน refresh token","ส่งให้ทุก API"],1,"API ควรรับ access token ที่ aud เป็นตัวเอง ไม่ใช่ ID token"],
 ["SP ต้องตรวจอะไรใน SAML assertion",["แค่ NameID","ลายเซ็น, Audience, เวลา, InResponseTo, assertion ID ไม่ซ้ำ","แค่ว่ามาจาก HTTPS","แค่ attribute groups"],1,"รวมถึงระวัง XML signature wrapping ที่ส่วนที่เซ็นไม่ใช่ส่วนที่อ่าน"],
 ["LDAP เป็น SSO protocol หรือไม่",["เป็น","ไม่เป็น เป็น protocol เข้าถึง directory ใช้ bind ตรวจ credential ได้","เป็นเฉพาะใน AD","เป็นเมื่อใช้ LDAPS"],1,"แต่ละแอปยังรับ password เอง"],
 ["Role explosion เป็นปัญหาของ model ใด และแก้ด้วยอะไร",["ABAC แก้ด้วย RBAC","RBAC แก้ด้วยการใช้ attribute (ABAC) ร่วม","ReBAC แก้ด้วย ACL","MAC แก้ด้วย DAC"],1,"เงื่อนไขอย่างสาขาหรือวงเงินเหมาะกับ attribute มากกว่าสร้าง role ใหม่ทุกกรณี"],
 ["ReBAC เหมาะกับระบบแบบไหน",["ระบบที่สิทธิ์มาจากความสัมพันธ์ เช่นเอกสารใน project ที่แชร์","ระบบทหารที่มีชั้นความลับ","ระบบที่มีผู้ใช้คนเดียว","ระบบไม่มี resource"],0,"เช่น Google Drive: viewer ของโฟลเดอร์เห็นไฟล์ข้างใน"],
 ["Policy Engine ตอบไม่ได้เพราะล่ม PEP ควรทำอย่างไร",["อนุญาตไปก่อน","ปฏิเสธ (fail closed / deny by default)","ถามผู้ใช้","ใช้ผลครั้งก่อนตลอดไป"],1,"Fail open เปิดช่องให้ผู้โจมตีทำให้ PDP ล่มแล้วผ่านทุกอย่าง"],
 ["Model ที่ระบบเป็นผู้กำหนดสิทธิ์ตามชั้นความลับ (label) ไม่ใช่เจ้าของ คือข้อใด",["DAC","MAC","RBAC","ACL"],1,"MAC: ใช้ label เช่น Secret / Top Secret เจ้าของข้อมูลเปลี่ยนเองไม่ได้"],
 ["ใน multi-tenant SaaS ทำไมแยก users ออกจาก memberships",["ลดขนาดตาราง","ให้คนเดียวอยู่หลายบริษัทและมี role ต่างกันในแต่ละที่","เพื่อความเร็ว login","บังคับโดย OAuth"],1,"users เก็บตัวตน memberships เก็บความสัมพันธ์กับ tenant พร้อม role"]
];

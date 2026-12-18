/* Chapter 3 step data and quiz. Tested by tests/data.test.mjs */
export const FLOWS = {
hmac:{title:"HMAC: ตั้งแต่ออก credential จนถึง 201 Created",
 actors:[{id:"adm",l:"Administrator"},{id:"iam",l:"Auth / IAM",s:"KMS · Secret Mgr"},{id:"bil",l:"Billing",s:"client + SDK"},{id:"fin",l:"Finance API",s:"middleware"},{id:"rs",l:"Replay Store",s:"Redis"}],
 steps:[
  {f:"adm",t:"iam",k:"wire",lb:"POST /admin/service-credentials",ti:"ลงทะเบียน service",b:"Administrator บอกระบบ Auth ว่า billing-service จะใช้ HMAC และได้ scope อะไร",code:`POST /admin/service-credentials
Content-Type: application/json

{ "service_id": "billing-service",
  "type": "hmac",
  "scopes": ["ledger:write"] }`},
  {f:"iam",t:"bil",k:"key",lb:"key_id + secret (ครั้งเดียว)",ti:"ออก Shared Secret",b:"Auth Server สุ่ม secret ส่งให้ Billing ครั้งเดียวผ่าน Secret Manager อีกสำเนาเก็บแบบเข้ารหัสใน KMS ให้ฝั่งผู้ตรวจ",code:`{ "key_id": "KEY001",
  "secret_key": "RANDOM_SHARED_SECRET" }`,chips:[["key","Secret: Secret Manager (Billing)"],["key","Secret: KMS / encrypted store (Verifier)"],["","Key ID: IAM DB + client config"],["","Scope: Authorization DB"]],tip:"Secret ต้องปกป้องทั้งสองฝั่ง ใครถือ secret ก็สร้าง MAC ที่ถูกต้องได้"},
  {f:"bil",t:"bil",k:"wire",lb:"สร้าง Signature Base",ti:"เตรียม canonical request",b:"SDK หรือ middleware ของ client ดึงส่วนสำคัญของ request มาเรียงตามกฎที่ตกลงกัน ถ้าสองฝั่งเรียงต่างกันแม้แต่ช่องว่างเดียว MAC จะไม่ตรง",code:`POST
/v1/journal-entries
1797600000          ← timestamp
RANDOM_NONCE        ← nonce
BODY_SHA256         ← SHA256(raw body)`},
  {f:"bil",t:"bil",k:"key",lb:"MAC = HMAC-SHA256(K, M)",ti:"คำนวณ HMAC",b:"ใช้ secret K กับ signature base M ได้ค่า 256 bit แล้ว encode เป็น base64 นี่คือการคำนวณ MAC ไม่ใช่การเข้ารหัส",code:`mac := hmac.New(sha256.New, secretKey)
mac.Write([]byte(signatureBase))
signature := base64.StdEncoding.EncodeToString(mac.Sum(nil))`},
  {f:"bil",t:"fin",k:"wire",lb:"POST + X-Signature (ไม่มี secret)",ti:"ส่ง request พร้อมลายเซ็น",b:"สังเกตว่าไม่มี secret อยู่ใน header เลย มีแค่ key id, timestamp, nonce และ MAC",code:`POST /v1/journal-entries HTTP/1.1
Host: finance.example.com
X-Key-ID: KEY001
X-Timestamp: 1797600000
X-Nonce: RANDOM_NONCE
X-Signature: BASE64_HMAC_VALUE
Idempotency-Key: TX001

{"transaction_id":"TX001","amount":1500}`},
  {f:"fin",t:"iam",k:"key",lb:"lookup KEY001 → secret",ti:"หา credential",b:"Middleware อ่าน X-Key-ID หา credential ตรวจว่ายัง active อยู่ แล้วดึง secret จากที่เก็บ (มักมี cache อายุสั้น)",checks:["Key ID มีอยู่จริง","สถานะ active ไม่ถูก revoke","ผูกกับ billing-service"]},
  {f:"fin",t:"fin",k:"wire",lb:"|now − ts| ≤ 300s ?",ti:"ตรวจเวลา",b:"Request ที่เก่าเกินช่วงที่ยอมรับถูกปฏิเสธทันที ไม่ต้องคำนวณต่อ ช่วงนี้ยังบอกด้วยว่าต้องเก็บ nonce ไว้นานเท่าไร"},
  {f:"fin",t:"fin",k:"key",lb:"คำนวณ MAC ใหม่ + เทียบ",ti:"Recompute และ constant-time compare",b:"Finance ไม่ได้ถอดรหัสอะไร แต่สร้าง signature base จาก request ที่ได้รับจริง คำนวณ MAC ใหม่ แล้วเทียบแบบใช้เวลาคงที่",code:`valid := hmac.Equal(receivedSignature, expectedSignature)`,tip:"ห้ามใช้ == เทียบ string เพราะหยุดทันทีที่ byte แรกไม่ตรง ผู้โจมตีจับเวลาแล้วเดาทีละ byte ได้"},
  {f:"fin",t:"rs",k:"wire",lb:"SET nonce NX EX 300",ti:"บันทึก nonce แบบ atomic",b:"ต้องเป็นคำสั่งเดียวที่ทั้งตรวจและบันทึก ถ้าแยกเป็น GET แล้ว SET สอง request ที่มาพร้อมกันจะผ่านทั้งคู่",code:`SET hmac:nonce:KEY001:RANDOM_NONCE 1 NX EX 300
→ OK   (ใหม่ ผ่าน)
→ nil  (เคยเห็นแล้ว = replay)`},
  {f:"fin",t:"fin",k:"ok",lb:"principal + scope ledger:write",ti:"สร้าง identity context และตรวจสิทธิ์",b:"ผ่านการยืนยันตัวตนแล้ว ต่อด้วย authorization และ business rule เช่น idempotency key ซ้ำหรือไม่",code:`principal_type = service
principal_id   = billing-service
auth_method    = hmac
scopes         = [ledger:write]`},
  {f:"fin",t:"bil",k:"ok",rep:1,lb:"201 Created",ti:"ตอบกลับ",b:"Finance รู้แล้วว่า request มาจากผู้ถือ credential ของ billing-service และส่วนที่เซ็นไม่ถูกแก้"}
 ]},
sig:{title:"Digital Signature: key pair, KMS และ Key Registry",
 actors:[{id:"kms",l:"KMS / HSM",s:"private key"},{id:"bil",l:"Billing"},{id:"reg",l:"Key Registry",s:"public keys"},{id:"fin",l:"Finance"}],
 steps:[
  {f:"kms",t:"kms",k:"key",lb:"CreateKey Ed25519",ti:"สร้าง key pair ใน KMS",b:"Private key เกิดและอยู่ใน KMS/HSM ตลอด ตั้งเป็น non-exportable",chips:[["key","Private key: ไม่ออกจาก KMS"]]},
  {f:"bil",t:"reg",k:"wire",lb:"register public key",ti:"ลงทะเบียน public key",b:"Public key เปิดเผยได้ เก็บใน registry พร้อมเจ้าของและสถานะ",code:`{ "key_id": "KEY001",
  "owner": "billing-service",
  "algorithm": "Ed25519",
  "public_key": "MCowBQYDK2VwAyEA…",
  "status": "active" }`},
  {f:"bil",t:"kms",k:"wire",lb:"Sign(signature base)",ti:"ขอให้ KMS เซ็น",b:"แอปส่ง signature base (หรือ digest) ให้ KMS เซ็นแทน แอปไม่เคยเห็น private key",code:`signature := ed25519.Sign(privateKey, []byte(signatureBase))
// หรือ kms.Sign(KeyId, Message, SigningAlgorithm)`},
  {f:"kms",t:"bil",k:"key",rep:1,lb:"signature",ti:"ได้ลายเซ็นกลับมา",b:"Signature = Sign(PrivateKey, Message) ข้อความเดิมยังอ่านได้ ลายเซ็นไม่ได้ซ่อนอะไร"},
  {f:"bil",t:"fin",k:"wire",lb:"POST + X-Signature + X-Key-ID",ti:"ส่ง request",b:"รูปแบบคล้าย HMAC ระบบจริงยังต้องมี timestamp, nonce และ canonicalization",code:`POST /v1/journal-entries
X-Key-ID: KEY001
X-Algorithm: Ed25519
X-Signature: BASE64_SIGNATURE

{"transaction_id":"TX001","amount":1500}`},
  {f:"fin",t:"reg",k:"wire",lb:"GET public key KEY001",ti:"ดึง public key",b:"Finance ถือแค่ public key จึงตรวจได้แต่ปลอมลายเซ็นไม่ได้ ผู้ตรวจกี่รายก็ใช้ key เดียวกันได้ (เหมือน JWKS ของ JWT)"},
  {f:"fin",t:"fin",k:"ok",lb:"Verify(pub, msg, sig)",ti:"ตรวจลายเซ็น",b:"ถ้าข้อความถูกแก้ หรือเซ็นด้วย private key อื่น ผลจะเป็น false",code:`valid := ed25519.Verify(publicKey, []byte(signatureBase), signature)`},
  {f:"fin",t:"bil",k:"ok",rep:1,lb:"201 Created",ti:"ตอบกลับ",b:"และเก็บ signature ไว้ใน audit log ได้ ใช้พิสูจน์ย้อนหลังว่า Billing เป็นผู้ส่ง (non-repudiation)"}
 ]},
mtls:{title:"mTLS: ออก cert แล้ว TLS 1.3 handshake แบบยืนยันสองฝั่ง",
 actors:[{id:"ca",l:"Intermediate CA"},{id:"bil",l:"Billing",s:"TLS client"},{id:"fin",l:"Finance",s:"TLS server"}],
 steps:[
  {f:"bil",t:"bil",k:"key",lb:"gen key pair",ti:"สร้าง key pair เอง",b:"Billing สร้าง private key ในเครื่องของตัวเอง (หรือใน HSM)",chips:[["key","billing.key ไม่ออกจากเครื่อง"]]},
  {f:"bil",t:"ca",k:"wire",lb:"CSR (public key + subject)",ti:"ส่ง CSR",b:"CSR มี subject, public key, extension ที่ขอ และลายเซ็นของผู้ขอเพื่อพิสูจน์ว่าถือ private key คู่กัน",code:`CSR
├── Subject Information
├── Public Key
├── Requested Extensions (SAN, EKU)
└── Signature (ด้วย billing.key)`},
  {f:"ca",t:"bil",k:"key",rep:1,lb:"billing.crt + ca-bundle",ti:"CA ออก certificate",b:"CA ตรวจตัวตนและ policy แล้วใช้ private key ของ CA เซ็น certificate",code:`billing.crt     certificate ของ Billing
billing.key     private key (สร้างเอง ไม่ได้มาจาก CA)
ca-bundle.crt   CA ที่ใช้ตรวจอีกฝั่ง

SAN: URI:spiffe://example.com/services/billing
EKU: clientAuth`},
  {f:"bil",t:"fin",k:"wire",lb:"DNS → TCP 3-way handshake",ti:"เปิด connection",b:"DNS resolution แล้ว TCP SYN, SYN-ACK, ACK (ตัวอย่างนี้ HTTPS ผ่าน TCP ไม่ใช่ HTTP/3 บน QUIC)"},
  {f:"bil",t:"fin",k:"wire",lb:"ClientHello",ti:"ClientHello",b:"Client บอกสิ่งที่รองรับ และส่ง key share ไปเลยเพื่อให้จบใน 1 round trip",code:`ClientHello
  supported_versions: TLS 1.3
  cipher_suites: TLS_AES_128_GCM_SHA256, …
  key_share: x25519 (public)
  signature_algorithms: ed25519, ecdsa_secp256r1_sha256, rsa_pss…
  server_name: finance.internal   (SNI)`},
  {f:"fin",t:"bil",k:"wire",rep:1,lb:"ServerHello (key_share)",ti:"ServerHello",b:"Server เลือก parameter และส่ง key share กลับ ตอนนี้ทั้งสองฝั่งคำนวณ handshake keys ได้แล้ว ข้อความหลังจากนี้ถูกเข้ารหัส"},
  {f:"fin",t:"bil",k:"wire",rep:1,lb:"{EncryptedExtensions}{CertificateRequest}",ti:"Server ขอ certificate จาก client",b:"CertificateRequest คือข้อความที่ทำให้เป็น mutual TLS ถ้าไม่มีข้อความนี้ client จะไม่ส่ง cert"},
  {f:"fin",t:"bil",k:"key",rep:1,lb:"{Certificate}{CertificateVerify}{Finished}",ti:"Server พิสูจน์ตัวเอง",b:"ส่ง cert chain ของ Finance แล้วใช้ private key เซ็น handshake transcript ใน CertificateVerify"},
  {f:"bil",t:"bil",k:"ok",lb:"ตรวจ chain ของ Finance",ti:"Billing ตรวจ server",checks:["Chain ไปถึง CA ที่เชื่อ","ยังไม่หมดอายุ / ไม่ถูกเพิกถอน","SAN ตรงกับ finance.internal","EKU serverAuth","CertificateVerify ถูกต้อง"]},
  {f:"bil",t:"fin",k:"key",lb:"{Certificate}{CertificateVerify}{Finished}",ti:"Client พิสูจน์ตัวเอง",b:"Billing ส่ง cert ของตัวเอง แล้วใช้ billing.key เซ็น transcript ทั้งหมด นี่คือหลักฐานว่าไม่ได้แค่ copy cert ของคนอื่นมา",tip:"ข้อสอบ: ข้อความที่พิสูจน์การถือ private key คือ CertificateVerify"},
  {f:"fin",t:"fin",k:"ok",lb:"ตรวจ cert → SPIFFE ID",ti:"Finance ตรวจ client",b:"ตรวจเหมือนกันทุกข้อ แล้วดึง identity จาก cert ที่ผ่านการตรวจ chain แล้วเท่านั้น",code:`cert := request.TLS.PeerCertificates[0]
serviceIdentity := extractSPIFFEID(cert)
// principal_type=service principal_id=billing-service auth_method=mtls`,checks:["Chain + วันหมดอายุ","EKU clientAuth","Revocation policy","SPIFFE ID อยู่ใน allowlist"]},
  {f:"bil",t:"fin",k:"wire",lb:"{POST /v1/ledger} application data",ti:"ส่ง HTTP ผ่าน connection ที่ยืนยันแล้ว",b:"Request นี้อาจไม่มี Authorization header เลย เพราะ identity มาจาก connection cert ไม่ได้อยู่ใน HTTP header",code:`POST /v1/ledger HTTP/1.1
Content-Type: application/json

{"transaction_id":"TX001","amount":1500}`},
  {f:"fin",t:"bil",k:"ok",rep:1,lb:"{201 Created}",ti:"ตอบกลับ",b:"หลัง authorization: Billing สร้าง ledger entry ได้ แต่ลบ audit log ไม่ได้ request ถัดไปใช้ connection เดิมได้โดยไม่ต้อง handshake ใหม่"}
 ]},
imds:{title:"AWS IAM Role บน EC2: จาก IMDSv2 ถึง S3 PutObject",
 actors:[{id:"sdk",l:"Billing + AWS SDK"},{id:"imds",l:"IMDS",s:"169.254.169.254"},{id:"sts",l:"AWS STS",s:"ออก temp creds"},{id:"s3",l:"Amazon S3",s:"+ IAM policy"}],
 steps:[
  {f:"sdk",t:"sdk",k:"wire",lb:"credential provider chain",ti:"SDK หา credential",b:"โค้ดไม่ได้ระบุ key เลย SDK ไล่หาตามลำดับ ไม่เจอที่อื่นจึงมาถาม IMDS",code:`cfg, err := config.LoadDefaultConfig(ctx)
client := s3.NewFromConfig(cfg)`},
  {f:"sdk",t:"imds",k:"wire",lb:"PUT /latest/api/token",ti:"ขอ IMDSv2 session token",b:"ต้องเป็น PUT และมี header TTL ช่วยกัน SSRF ที่ทำได้แค่ GET",code:`PUT /latest/api/token
X-aws-ec2-metadata-token-ttl-seconds: 21600`},
  {f:"imds",t:"sdk",k:"key",rep:1,lb:"session token (hop limit 1)",ti:"ได้ token",b:"Response มี IP TTL = hop limit ถ้า container อยู่หลัง bridge อีกชั้น packet จะหมดอายุก่อนถึง"},
  {f:"sdk",t:"imds",k:"wire",lb:"GET …/iam/security-credentials/",ti:"ถามชื่อ role",code:`GET /latest/meta-data/iam/security-credentials/
X-aws-ec2-metadata-token: <token>
→ billing-service-role`},
  {f:"imds",t:"sts",k:"wire",lb:"AssumeRole (instance profile)",ti:"เบื้องหลัง: EC2 ขอ credential ให้ role",b:"Platform รู้ว่า instance นี้ผูกกับ instance profile ไหน จึงออก credential ของ role นั้นให้ แอปไม่ได้เรียก STS เอง"},
  {f:"sts",t:"imds",k:"key",rep:1,lb:"ASIA… + SessionToken",ti:"Temporary credential",code:`{ "AccessKeyId": "ASIA…TEMP",
  "SecretAccessKey": "TEMPORARY_SECRET_KEY",
  "Token": "SESSION_TOKEN",
  "Expiration": "2026-12-18T15:00:00Z" }`},
  {f:"imds",t:"sdk",k:"key",rep:1,lb:"GET …/billing-service-role",ti:"SDK ได้ credential",b:"SDK เก็บใน memory ไม่เขียนลงไฟล์ ไม่ใช่ IAM user key ถาวร"},
  {f:"sdk",t:"sdk",k:"key",lb:"SigV4 sign",ti:"เซ็น request ด้วย SigV4",b:"SigV4 ก็คือ HMAC แบบในข้อ 1 นั่นเอง derive key เป็นชั้นๆ จาก secret + วันที่ + region + service"},
  {f:"sdk",t:"s3",k:"wire",lb:"PUT /invoice-001.pdf + Authorization",ti:"เรียก S3",code:`PUT /invoice-001.pdf
Host: billing-documents.s3.amazonaws.com
Authorization: AWS4-HMAC-SHA256 Credential=ASIA…/20261218/ap-southeast-1/s3/aws4_request, SignedHeaders=…, Signature=…
X-Amz-Date: 20261218T080000Z
X-Amz-Security-Token: SESSION_TOKEN`},
  {f:"s3",t:"s3",k:"ok",lb:"ตรวจ sig + policy",ti:"S3 ตรวจ",checks:["Signature ถูกต้อง","Session token ยังไม่หมดอายุ","IAM policy อนุญาต s3:PutObject บน billing-documents/*","Bucket policy / SCP / condition อื่นไม่ปฏิเสธ"],code:`{ "Effect": "Allow",
  "Action": ["s3:PutObject"],
  "Resource": "arn:aws:s3:::billing-documents/*" }`},
  {f:"s3",t:"sdk",k:"ok",rep:1,lb:"200 OK",ti:"บันทึก object แล้ว"},
  {f:"sdk",t:"imds",k:"wire",lb:"refresh ก่อน Expiration",ti:"Credential ใกล้หมดอายุ",b:"SDK ขอใหม่เองอัตโนมัติ ไม่มีใครต้องเข้า console ไปสร้าง key ใหม่"}
 ]},
spire:{title:"SPIRE: attestation, ออก SVID, mTLS, rotate",
 actors:[{id:"srv",l:"SPIRE Server",s:"CA + registry"},{id:"agt",l:"SPIRE Agent",s:"Node A"},{id:"os",l:"Kernel / kubelet"},{id:"bil",l:"Billing pod"},{id:"fin",l:"Finance pod",s:"Node B"}],
 steps:[
  {f:"agt",t:"srv",k:"wire",lb:"node attestation",ti:"Agent พิสูจน์ว่าอยู่บน node ที่อนุญาต",b:"ใช้หลักฐานจาก platform เช่น AWS instance identity document หรือ Kubernetes projected service account token (PSAT)",chips:[["","aws_iid"],["","k8s_psat"],["","join_token"]]},
  {f:"srv",t:"agt",k:"key",rep:1,lb:"agent SVID + registration entries",ti:"Server ไว้ใจ agent",b:"Agent ได้ identity ของตัวเอง และรายการ workload ที่ node นี้มีสิทธิ์ขอ SVID ให้"},
  {f:"bil",t:"agt",k:"wire",lb:"connect agent.sock (Workload API)",ti:"Workload เรียก Workload API",b:"Billing เปิด Unix domain socket โดยไม่ต้องมี secret อะไรเลย",code:`/run/spire/sockets/agent.sock`},
  {f:"agt",t:"os",k:"wire",lb:"PID ของ caller คือใคร?",ti:"Workload attestation",b:"Agent ไม่เชื่อสิ่งที่ process บอก แต่ถาม kernel ว่า PID ที่ต่อ socket คือใคร แล้วถาม kubelet ว่า pod นั้นมี namespace/service account อะไร"},
  {f:"os",t:"agt",k:"wire",rep:1,lb:"ns=production sa=billing",ti:"ได้ selector",code:`k8s:ns:production
k8s:sa:billing
k8s:container-image:registry/billing@sha256:…`},
  {f:"agt",t:"agt",k:"ok",lb:"match registration entry",ti:"จับคู่กับ entry",code:`Namespace: production
ServiceAccount: billing
        ↓
spiffe://solo.example.com/services/billing`},
  {f:"agt",t:"bil",k:"key",rep:1,lb:"X.509-SVID + key + bundle",ti:"ออก SVID",b:"Workload ได้ cert, private key และ trust bundle สำหรับตรวจอีกฝั่ง",chips:[["","SPIFFE ID"],["","X.509 chain"],["key","Private key"],["","Trust bundle"]]},
  {f:"bil",t:"fin",k:"key",lb:"mTLS ด้วย X.509-SVID ทั้งสองฝั่ง",ti:"Establish mTLS",b:"ขั้นตอนเหมือนข้อ 3 แต่ cert มาจาก SPIRE อัตโนมัติ และแต่ละฝั่งตรวจ SPIFFE ID ของอีกฝั่ง"},
  {f:"fin",t:"fin",k:"ok",lb:"policy: billing → ledger:write",ti:"Authorization ตาม SPIFFE ID",b:"Application หรือ proxy ตรวจว่า SPIFFE ID นี้เรียก operation นี้ได้ไหม"},
  {f:"agt",t:"bil",k:"key",rep:1,lb:"SVID ใหม่ก่อนหมดอายุ (stream)",ti:"Rotate อัตโนมัติ",b:"Workload API เป็น stream ส่ง SVID ใหม่มาให้เรื่อยๆ แอปหรือ proxy ต้องโหลด cert ใหม่ได้โดยไม่ restart ทำให้ cert อายุสั้นได้ระดับชั่วโมง"}
 ]},
krb:{title:"Kerberos: AS → TGS → AP",
 actors:[{id:"c",l:"Client",s:"book@COMPANY"},{id:"as",l:"KDC: AS",s:"Authentication"},{id:"tgs",l:"KDC: TGS",s:"Ticket Granting"},{id:"svc",l:"File Server",s:"cifs/fileserver"}],
 steps:[
  {f:"c",t:"as",k:"key",lb:"AS-REQ [timestamp]K_user",ti:"AS-REQ พร้อม pre-authentication",b:"Client ไม่ส่ง password แต่ใช้ key ที่ derive จาก password เข้ารหัส timestamp ไปพิสูจน์",code:`AS-REQ
├── cname: book@COMPANY.EXAMPLE
├── realm: COMPANY.EXAMPLE
├── sname: krbtgt/COMPANY.EXAMPLE
├── nonce
└── PA-ENC-TIMESTAMP: [now]K_user`},
  {f:"as",t:"as",k:"ok",lb:"ถอด timestamp ด้วย K_user",ti:"KDC ตรวจ pre-auth",b:"KDC มี K_user ในฐานข้อมูล principal ถอดได้และเวลาอยู่ในช่วง 5 นาที แปลว่าผู้ขอรู้ password",tip:"ถ้าบัญชีปิด pre-auth KDC จะตอบใครก็ได้ = เสี่ยง AS-REP Roasting"},
  {f:"as",t:"c",k:"key",rep:1,lb:"AS-REP: TGT[K_krbtgt] + [K_c,tgs]K_user",ti:"ได้ TGT และ session key",b:"TGT ล็อกด้วย key ของ krbtgt ที่ client เปิดไม่ได้ ส่วน session key ล็อกด้วย K_user ให้ client เปิดได้",code:`AS-REP
├── TGT = [ client, K_c,tgs, เวลา, PAC ]K_krbtgt
└── [ K_c,tgs, nonce, เวลา ]K_user`,chips:[["key","TGT ล็อกด้วย K_krbtgt"],["key","Session key ล็อกด้วย K_user"]]},
  {f:"c",t:"c",k:"key",lb:"เก็บ TGT + K_c,tgs ใน cache",ti:"Credential cache",b:"OS เก็บไว้ (Windows: LSASS, Linux: /tmp/krb5cc_*) ดูได้ด้วย klist ตรงนี้คือที่ผู้โจมตีขโมยไป pass-the-ticket"},
  {f:"c",t:"tgs",k:"key",lb:"TGS-REQ: TGT + [auth]K_c,tgs + SPN",ti:"ขอ service ticket",b:"ส่ง TGT คืนไป พร้อม authenticator (ชื่อ + เวลา) ล็อกด้วย session key เพื่อพิสูจน์ว่าเป็นเจ้าของ TGT จริง",code:`TGS-REQ
├── TGT
├── Authenticator = [ book, now ]K_c,tgs
└── sname: cifs/fileserver.company.example`},
  {f:"tgs",t:"tgs",k:"ok",lb:"เปิด TGT ด้วย K_krbtgt",ti:"TGS ตรวจ",checks:["เปิด TGT ด้วย K_krbtgt ได้ K_c,tgs","ใช้ K_c,tgs เปิด authenticator","ชื่อใน authenticator ตรงกับ TGT","เวลาไม่คลาดเกิน 5 นาที และไม่เคยเห็น"],tip:"ถ้าผู้โจมตีได้ K_krbtgt ก็สร้าง TGT ปลอมเองได้ = Golden Ticket"},
  {f:"tgs",t:"c",k:"key",rep:1,lb:"TGS-REP: Ticket[K_svc] + [K_c,s]K_c,tgs",ti:"ได้ service ticket",code:`TGS-REP
├── Service Ticket = [ book, K_c,s, เวลา, PAC ]K_svc
└── [ K_c,s, เวลา ]K_c,tgs`,tip:"Service ticket ล็อกด้วย key ที่มาจาก password ของ service account ใครก็ขอได้แล้ว crack offline = Kerberoasting"},
  {f:"c",t:"svc",k:"key",lb:"AP-REQ: Ticket + [auth]K_c,s",ti:"ใช้ ticket กับ File Server",b:"Client คุยกับ File Server ตรงๆ KDC ไม่ต้องอยู่ในเส้นทางนี้แล้ว"},
  {f:"svc",t:"svc",k:"ok",lb:"เปิด ticket ด้วย keytab",ti:"File Server ตรวจ",b:"Server ใช้ long-term key ของตัวเอง (keytab) เปิด ticket ได้ K_c,s แล้วเปิด authenticator ตรวจชื่อและเวลา",tip:"ถ้าได้ K_svc ก็ปลอม ticket เข้า service นี้ได้ = Silver Ticket"},
  {f:"svc",t:"c",k:"key",rep:1,lb:"AP-REP [timestamp]K_c,s",ti:"Mutual authentication",b:"Server พิสูจน์กลับว่าเปิด ticket ได้จริง จึงรู้ K_c,s client จึงรู้ว่าไม่ได้คุยกับ server ปลอม"},
  {f:"svc",t:"svc",k:"ok",lb:"authorization จาก PAC/ACL",ti:"ตรวจสิทธิ์",b:"Authentication จบแล้ว File Server ดูกลุ่มของ book จาก PAC แล้วเทียบกับ ACL ของ folder"}
 ]},
system:{title:"ERP สร้าง Invoice: user identity + service identity",
 actors:[{id:"u",l:"Book",s:"browser + passkey"},{id:"bff",l:"ERP Web / BFF"},{id:"gw",l:"API Gateway"},{id:"erp",l:"ERP Service",s:"erp-service"},{id:"fin",l:"Finance Service"}],
 steps:[
  {f:"u",t:"bff",k:"key",lb:"Passkey (WebAuthn assertion)",ti:"มนุษย์ยืนยันตัวตน",b:"เบราว์เซอร์เซ็น challenge ด้วย private key ของ passkey (บทที่แล้ว)"},
  {f:"bff",t:"u",k:"wire",rep:1,lb:"Set-Cookie: session (HttpOnly)",ti:"Session ฝั่งเบราว์เซอร์",b:"Token จริงอยู่ที่ BFF เบราว์เซอร์ถือแค่ session cookie"},
  {f:"u",t:"bff",k:"wire",lb:"POST /invoices (cookie)",ti:"Book สร้าง invoice"},
  {f:"bff",t:"gw",k:"wire",lb:"Bearer access token (sub=U001)",ti:"BFF เรียก API",b:"Access token อายุสั้น เซ็นโดย auth server มี sub, tenant, scope"},
  {f:"gw",t:"gw",k:"ok",lb:"validate token + route",ti:"Gateway ตรวจ token",checks:["ลายเซ็นตรงกับ JWKS","exp / aud / iss","scope invoices:write"]},
  {f:"gw",t:"erp",k:"key",lb:"mTLS + signed identity context",ti:"ส่งต่อแบบเชื่อถือได้",b:"Gateway → ERP ใช้ mTLS และส่ง context ที่เซ็นแล้ว ไม่ใช่ header ธรรมดาที่ใครก็ใส่ได้"},
  {f:"erp",t:"erp",k:"ok",lb:"สร้าง invoice",ti:"Business logic ใน ERP"},
  {f:"erp",t:"fin",k:"key",lb:"mTLS(SVID erp) + delegated token",ti:"ERP เรียก Finance ในนามของ Book",b:"Workload identity ของ ERP ผ่าน mTLS บอก caller ส่วน delegated token (token exchange) บอก actor",code:`caller ← spiffe://solo.example.com/services/erp
actor  ← token.act / sub = U001`},
  {f:"fin",t:"fin",k:"ok",lb:"ตรวจ actor + caller + tenant",ti:"Finance ตัดสิน",checks:["caller erp-service ได้รับอนุญาต journal.create","actor U001 เป็นสมาชิก T001 และมีสิทธิ์","ไม่ข้าม tenant"],code:`{ "actor": {"type":"user","id":"U001"},
  "caller": {"type":"service","id":"erp-service"},
  "tenant_id": "T001",
  "action": "journal.create" }`},
  {f:"fin",t:"fin",k:"ok",lb:"Journal Entry + Audit Event",ti:"บันทึกและ audit",b:"Audit event เก็บ actor, caller, tenant, action, auth method และผลลัพธ์"},
  {f:"fin",t:"erp",k:"ok",rep:1,lb:"201 Created",ti:"ตอบกลับไล่ไปจนถึงหน้าจอของ Book"}
 ]}
};

export const QUIZ=[
 ["กลไกใดให้ non-repudiation ได้",["HMAC-SHA256","Digital signature ด้วย private key","API key ผ่าน HTTPS","TLS แบบปกติ"],1,"HMAC ใช้ secret ร่วม ฝั่งผู้รับก็สร้าง MAC เดียวกันได้ จึงพิสูจน์ไม่ได้ว่าใครเป็นผู้สร้าง signature มีผู้ถือ private key คนเดียว"],
 ["ใน mTLS แบบ TLS 1.3 ข้อความใดพิสูจน์ว่า client ถือ private key ของ certificate จริง",["ClientHello","Certificate","CertificateVerify","Finished"],2,"Certificate เป็นข้อมูลสาธารณะ copy ได้ CertificateVerify คือการเซ็น handshake transcript ด้วย private key"],
 ["Finance ได้ request ที่ MAC ถูกต้อง แต่ nonce เคยถูกใช้ไปแล้ว ควรทำอะไร",["ยอมรับ เพราะ MAC ถูก","ปฏิเสธ เพราะเป็น replay","ยอมรับแต่บันทึก log","ขอให้ client เซ็นใหม่แล้วยอมรับ request เดิม"],1,"MAC ถูกต้องไม่ได้แปลว่าเป็น request ใหม่ ผู้โจมตีส่ง request ที่ดักได้ซ้ำได้ทั้งก้อน"],
 ["Nonce ต่างจาก Idempotency Key อย่างไร",["เหมือนกัน","Nonce กันการยืนยัน request ซ้ำ ส่วน Idempotency Key กันผลทางธุรกิจซ้ำ","Nonce ใช้กับ GET เท่านั้น","Idempotency Key ใช้แทน signature ได้"],1,"Client retry ด้วย nonce ใหม่ได้ (เป็น request ใหม่จริง) แต่ Idempotency Key เดิมทำให้ไม่ลง journal ซ้ำ"],
 ["ทำไมต้องเทียบ MAC แบบ constant-time",["ให้เร็วขึ้น","กัน timing attack ที่เดา MAC ทีละ byte","กัน replay","เพราะ base64 เทียบตรงๆ ไม่ได้"],1,"การเทียบปกติหยุดเมื่อเจอ byte ที่ต่าง เวลาตอบจึงบอกได้ว่าเดาถูกไปกี่ byte"],
 ["ทำไม HMAC ปลอดภัยกว่า SHA256(key || message)",["เร็วกว่า","กัน length-extension attack ได้","เข้ารหัสข้อความด้วย","ไม่ต้องใช้ key"],1,"SHA-256 แบบ Merkle–Damgård ให้ผู้โจมตีต่อท้ายข้อความแล้วคำนวณ hash ใหม่ได้ HMAC hash สองชั้นด้วย ipad/opad จึงกันได้"],
 ["ขั้นแรกของ IMDSv2 คืออะไร",["GET /latest/meta-data/","PUT /latest/api/token","POST /sts/AssumeRole","GET /latest/user-data"],1,"IMDSv2 ต้องขอ session token ด้วย PUT ก่อน ช่วยกัน SSRF ที่ส่งได้แค่ GET"],
 ["Access key ที่ขึ้นต้นด้วย ASIA หมายถึงอะไร",["IAM user key ถาวร","Temporary credential จาก STS ต้องใช้กับ session token","Root account key","KMS key"],1,"AKIA = long-term ส่วน ASIA = temporary"],
 ["TGT ใน Kerberos ถูกเข้ารหัสด้วย key ใด",["Password ของผู้ใช้","Key ของ krbtgt account","Key ของ file server","Session key ของ client"],1,"Client เปิด TGT ไม่ได้ มีแค่ KDC ที่รู้ key ของ krbtgt ถ้ารั่วจะเกิด Golden Ticket"],
 ["การขอ service ticket ของ SPN แล้วนำไป crack password แบบ offline เรียกว่าอะไร",["Golden Ticket","Pass-the-Hash","Kerberoasting","AS-REP Roasting"],2,"Service ticket ล็อกด้วย key ที่มาจาก password ของ service account ผู้ใช้ทั่วไปขอได้ แล้ว crack นอกระบบ"],
 ["ทำไม Kerberos ต้องให้นาฬิกาตรงกัน",["เพื่อ log ให้สวย","Authenticator มี timestamp ใช้กัน replay ค่าเริ่มต้นคลาดได้ 5 นาที","เพราะ ticket ไม่มีวันหมดอายุ","เพื่อเลือก cipher"],1,"ถ้าเวลาคลาดเกินช่วงที่ยอมรับ KDC และ service จะปฏิเสธ (KRB_AP_ERR_SKEW)"],
 ["Trust domain ของ spiffe://solo.example.com/services/billing คืออะไร",["spiffe","solo.example.com","/services/billing","billing"],1,"ส่วนหลัง scheme คือ trust domain ส่วน path คือ workload"],
 ["Gateway ถอด mTLS แล้วส่ง X-Client-Id: billing ไป Finance ความเสี่ยงหลักคืออะไร",["TLS ช้าลง","ถ้า Finance เชื่อ header นี้จากทุกที่ ใครก็อ้างเป็น billing ได้","Header ยาวเกิน","Certificate หมดอายุเร็ว"],1,"ต้องให้ Gateway ลบ header นี้จากภายนอก เซ็น context หรือใช้ mTLS ช่วง Gateway→Finance และปิดทางเข้าตรง"],
 ["ใน CSR สิ่งใดไม่ได้ถูกส่งไปหา CA",["Public key","Subject","Private key","Requested extensions"],2,"Private key อยู่กับเจ้าของเสมอ CSR มีแค่ลายเซ็นที่พิสูจน์ว่าถือ private key"],
 ["ข้อใดจับคู่กลไกกับ layer ถูก",["mTLS = HTTP message","HMAC = transport","mTLS = transport connection, HMAC = HTTP message","Kerberos = runtime"],2,"mTLS ตรวจทีละ connection HMAC ตรวจทีละ request"],
 ["JWT-SVID ต่างจาก X.509-SVID อย่างไรในแง่ความเสี่ยง",["ไม่มีความต่าง","JWT-SVID เป็น bearer token ถูก replay ได้ ต้องจำกัด audience และอายุ","X.509-SVID replay ได้ง่ายกว่า","JWT-SVID ใช้ทำ mTLS"],1,"X.509-SVID ผูกกับ private key ใน handshake ส่วน JWT ใครถือก็ใช้ได้จนหมดอายุ"]
];

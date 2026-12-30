/**
 * The whole curriculum in one place. To add a topic or chapter:
 *  1. add a Chapter to a Track below (status "planned" shows it on the home page; set `overview`
 *     to an anchor in chapter 00 so readers can start from the overview section);
 *  2. when it has content, add modules/learn/chapters/<slug>/content.ts and data.js
 *     (and labs.js if it has labs, registered in modules/learn/labs.ts; the page markup in pages.ts), register it in CONTENT
 *     and set status "open".
 * tests/learn.test.ts checks that everything lines up.
 */
import * as ch00 from "./chapters/00-auth-architecture/data.js";
import * as ch12 from "./chapters/12-machine-identity/data.js";

export type CertId = "secplus" | "cissp" | "ccsp" | "aws-sec" | "cloud-sec" | "cks" | "oscp";

export type Cert = { id: CertId; name: string; short: string; vendor: string };

export const CERTS: Cert[] = [
  { id: "secplus", name: "CompTIA Security+", short: "Security+", vendor: "CompTIA" },
  { id: "cissp", name: "ISC2 CISSP", short: "CISSP", vendor: "ISC2" },
  { id: "ccsp", name: "ISC2 CCSP", short: "CCSP", vendor: "ISC2" },
  { id: "aws-sec", name: "AWS Certified Security – Specialty", short: "AWS Security", vendor: "AWS" },
  { id: "cloud-sec", name: "Google PCSE / Azure AZ-500 / SC-300", short: "GCP / Azure", vendor: "Google · Microsoft" },
  { id: "cks", name: "CNCF Certified Kubernetes Security Specialist", short: "CKS", vendor: "CNCF" },
  { id: "oscp", name: "OSCP / CRTP / OSWE", short: "OSCP / CRTP", vendor: "OffSec · Altered Security" },
];

export type ChapterStatus = "open" | "next" | "planned";

export type Chapter = {
  slug: string;
  no: string;
  title: string;
  en: string;
  status: ChapterStatus;
  summary: string;
  topics: string[];
  certs: CertId[];
  minutes?: number;
  /** Anchor in chapter 00 that already covers this topic at overview depth. */
  overview?: string;
};

export type Track = { id: string; title: string; en: string; blurb: string; chapters: Chapter[] };

export const OVERVIEW_SLUG = "00-auth-architecture";

export const TRACKS: Track[] = [
  {
    id: "foundations",
    title: "พื้นฐาน",
    en: "Foundations",
    blurb: "ภาพรวมทั้งระบบ คำศัพท์ที่ต้องแยกให้ออก และ crypto กับ HTTP ที่ทุกบทหลังจากนี้ใช้",
    chapters: [
      {
        slug: OVERVIEW_SLUG, no: "00", title: "ระบบ Auth มีกี่แบบ และออกแบบอย่างไร", en: "Authentication & Authorization Architecture",
        status: "open", minutes: 75,
        summary: "แผนที่ของทั้งสาขา: วิธียืนยันตัวตน session/token, OAuth/OIDC/SAML, authorization model, policy engine และ IAM platform",
        topics: ["8 หมวดของ Auth", "Password · OTP · Passkey", "Session · JWT · Opaque", "OAuth · OIDC · SAML", "RBAC · ABAC · ReBAC", "PDP / PEP", "Enterprise IAM"],
        certs: ["secplus", "cissp", "ccsp", "cloud-sec", "aws-sec"],
      },
      {
        slug: "01-identity-principal", no: "01", title: "Identity, Principal, Subject และ Credential", en: "Identity Fundamentals",
        status: "next", overview: "map",
        summary: "แยกให้ออกว่า identity, account, principal, subject และ credential ต่างกันอย่างไร และความไว้ใจเริ่มที่ไหน",
        topics: ["Identity vs Account", "Principal / Subject", "Credential", "Trust", "AuthN vs AuthZ"],
        certs: ["secplus", "cissp"],
      },
      {
        slug: "02-crypto-foundations", no: "02", title: "Password, Hashing, Encryption และ Digital Signature", en: "Crypto for Auth",
        status: "planned", overview: "password",
        summary: "ทำไมเก็บ password ด้วย SHA-256 ไม่พอ, salt/pepper, Argon2id และความต่างของ hash, MAC, encryption, signature",
        topics: ["Argon2id / bcrypt", "Salt · Pepper", "HMAC", "Symmetric / Asymmetric", "Signature"],
        certs: ["secplus", "cissp", "ccsp"],
      },
      {
        slug: "03-http-session-csrf-xss", no: "03", title: "HTTP, Cookie, Session, CSRF และ XSS", en: "Web Session Security",
        status: "planned", overview: "session",
        summary: "สร้าง session auth จากศูนย์ แล้วไล่การโจมตีที่ตามมา: fixation, CSRF, XSS ขโมย session",
        topics: ["Cookie flags", "Session store", "Session fixation", "CSRF", "XSS"],
        certs: ["secplus", "cissp", "oscp"],
      },
    ],
  },
  {
    id: "tokens",
    title: "Token และ Session",
    en: "Tokens & Sessions",
    blurb: "เมื่อยืนยันตัวตนแล้ว ระบบจำผู้ใช้อย่างไร และยกเลิกสิทธิ์ทันทีได้อย่างไร",
    chapters: [
      {
        slug: "04-jwt-jose", no: "04", title: "JWT, JWS, JWE, JWKS และ Key Rotation", en: "JOSE in Depth",
        status: "planned", overview: "jwt",
        summary: "โครงสร้าง JWT ทีละ byte, การตรวจที่ถูกต้อง, alg confusion, JWKS และการหมุน signing key",
        topics: ["JWS / JWE", "Claims", "JWKS · kid", "alg none", "Key rotation"],
        certs: ["secplus", "cissp", "cloud-sec", "oscp"],
      },
      {
        slug: "05-tokens-revocation", no: "05", title: "Access Token, Refresh Token และ Revocation", en: "Token Lifecycle",
        status: "planned", overview: "refresh",
        summary: "อายุ token, refresh rotation, reuse detection, introspection และ sender-constrained token",
        topics: ["Refresh rotation", "Reuse detection", "Introspection", "Revocation", "DPoP / mTLS-bound"],
        certs: ["cissp", "cloud-sec"],
      },
    ],
  },
  {
    id: "protocols",
    title: "Protocol และ Federation",
    en: "Protocols & Federation",
    blurb: "มาตรฐานที่ระบบหลายตัวใช้แลกตัวตนและสิทธิ์กัน",
    chapters: [
      {
        slug: "06-oauth2", no: "06", title: "OAuth 2.0 และ Grant Types ทุกแบบ", en: "OAuth 2.0",
        status: "planned", overview: "oauth",
        summary: "Authorization Code + PKCE ทีละ request, client credentials, device flow และ grant ที่เลิกใช้แล้ว",
        topics: ["Auth Code + PKCE", "Client Credentials", "Device Flow", "state · redirect_uri", "OAuth 2.1"],
        certs: ["secplus", "cissp", "cloud-sec", "aws-sec"],
      },
      {
        slug: "07-oidc-sso", no: "07", title: "OpenID Connect และ SSO", en: "OpenID Connect",
        status: "planned", overview: "oidc",
        summary: "ID token, nonce, discovery, userinfo และการทำ single sign-on / logout",
        topics: ["ID Token", "nonce", "Discovery", "UserInfo", "SSO / SLO"],
        certs: ["secplus", "cissp", "cloud-sec"],
      },
      {
        slug: "08-saml-ldap-kerberos", no: "08", title: "SAML, LDAP, Active Directory และ Kerberos", en: "Enterprise Protocols",
        status: "planned", overview: "saml",
        summary: "SAML assertion, LDAP bind และ directory, Active Directory กับ Kerberos ในองค์กร",
        topics: ["SAML SP / IdP", "XML Signature", "LDAP Bind", "Active Directory", "Kerberos"],
        certs: ["secplus", "cissp", "cloud-sec", "oscp"],
      },
      {
        slug: "14-federation-brokering", no: "14", title: "Identity Federation และ Identity Brokering", en: "Federation",
        status: "planned", overview: "saml",
        summary: "เชื่อม IdP ของลูกค้าหลายเจ้าเข้าระบบเดียว, account linking และ just-in-time provisioning",
        topics: ["Federation", "Broker", "Account linking", "JIT provisioning", "Home realm discovery"],
        certs: ["cissp", "ccsp", "cloud-sec"],
      },
    ],
  },
  {
    id: "authn",
    title: "วิธียืนยันตัวตน",
    en: "Authentication Methods",
    blurb: "พิสูจน์ว่าเป็นตัวจริงด้วยอะไร และแบบไหนกัน phishing ได้",
    chapters: [
      {
        slug: "09-mfa-passkey", no: "09", title: "OTP, MFA, FIDO2, WebAuthn และ Passkey", en: "MFA & Passkeys",
        status: "planned", overview: "passkey",
        summary: "OTP แต่ละแบบ, TOTP ทำงานอย่างไร, MFA ที่แท้จริง, step-up และ passkey ที่กัน phishing",
        topics: ["SMS / Email OTP", "TOTP / HOTP", "MFA factors", "Step-up", "WebAuthn / Passkey"],
        certs: ["secplus", "cissp", "cloud-sec"],
      },
    ],
  },
  {
    id: "authz",
    title: "Authorization",
    en: "Authorization",
    blurb: "รู้แล้วว่าใคร ต่อไปคือทำอะไรได้บ้าง",
    chapters: [
      {
        slug: "10-authz-models", no: "10", title: "RBAC, ABAC, ReBAC และ ACL", en: "Authorization Models",
        status: "planned", overview: "authz",
        summary: "ออกแบบ schema ของแต่ละแบบ, role explosion, policy จาก attribute และสิทธิ์จาก relationship",
        topics: ["RBAC schema", "ABAC", "ReBAC / Zanzibar", "ACL · DAC · MAC", "IDOR / BOLA"],
        certs: ["secplus", "cissp", "ccsp", "aws-sec"],
      },
      {
        slug: "11-policy-engine", no: "11", title: "Policy Engine, PDP, PEP, PAP และ PIP", en: "Policy Engines",
        status: "planned", overview: "pdp",
        summary: "แยกการตัดสินสิทธิ์ออกจากโค้ด, OPA / Cedar, fail closed และ deny by default",
        topics: ["PDP · PEP · PAP · PIP", "OPA / Rego", "Cedar", "Deny by default", "Decision log"],
        certs: ["cissp", "ccsp", "aws-sec"],
      },
    ],
  },
  {
    id: "machine",
    title: "Machine Identity",
    en: "Machine Identity",
    blurb: "Service, server และ workload พิสูจน์ตัวตนกันเองอย่างไร",
    chapters: [
      {
        slug: "12-machine-identity", no: "12", title: "API Key, HMAC, mTLS และ Workload Identity", en: "Machine-to-Machine Authentication",
        status: "open", minutes: 60,
        summary: "Finance API รู้ได้อย่างไรว่า request มาจาก Billing จริง ไล่ทีละขั้นตั้งแต่ HMAC จนถึง Kerberos",
        topics: ["HMAC", "Digital Signature", "mTLS / TLS 1.3", "IAM Role + IMDSv2", "SPIFFE / SPIRE", "Kerberos"],
        certs: ["secplus", "cissp", "ccsp", "aws-sec", "cloud-sec", "cks", "oscp"],
      },
    ],
  },
  {
    id: "platform",
    title: "IAM Platform และการดูแล",
    en: "IAM Platform & Operations",
    blurb: "ประกอบทุกอย่างเป็นแพลตฟอร์มที่รองรับหลายองค์กร ดูแลสิทธิ์ตลอดอายุ และไม่ล่ม",
    chapters: [
      {
        slug: "13-multi-tenant-iam", no: "13", title: "Multi-tenant IAM Architecture", en: "Multi-tenant IAM",
        status: "planned", overview: "solo",
        summary: "แยก identity ออกจาก membership, role ต่อ tenant และ tenant isolation ถึงระดับ database",
        topics: ["Organizations", "Memberships", "Role bindings", "Tenant isolation", "Row-level security"],
        certs: ["cissp", "ccsp"],
      },
      {
        slug: "15-scim-lifecycle", no: "15", title: "SCIM, Provisioning และ Identity Lifecycle", en: "Identity Lifecycle",
        status: "planned", overview: "iam",
        summary: "Joiner-Mover-Leaver, SCIM, deprovisioning ที่ไม่หลุด และ account recovery",
        topics: ["SCIM 2.0", "JML", "Deprovisioning", "Account recovery", "Orphan accounts"],
        certs: ["secplus", "cissp", "cloud-sec"],
      },
      {
        slug: "16-pam-governance", no: "16", title: "Privileged Access Management และ Governance", en: "PAM & Governance",
        status: "planned", overview: "iam",
        summary: "Just-in-time admin, vault, session recording, access review และ separation of duties",
        topics: ["PAM", "JIT access", "Break-glass", "Access review", "SoD"],
        certs: ["secplus", "cissp", "ccsp"],
      },
      {
        slug: "17-zero-trust", no: "17", title: "Zero Trust Architecture", en: "Zero Trust",
        status: "planned",
        summary: "ไม่เชื่อเพราะอยู่ในเครือข่าย: ตรวจตัวตน อุปกรณ์ และบริบททุกครั้ง",
        topics: ["NIST SP 800-207", "PE / PA / PEP", "Device posture", "Microsegmentation", "Continuous verification"],
        certs: ["secplus", "cissp", "ccsp", "cloud-sec"],
      },
      {
        slug: "18-threat-modeling", no: "18", title: "Auth Threat Modeling และ Security Testing", en: "Threat Modeling",
        status: "planned",
        summary: "STRIDE กับระบบ auth, การโจมตีที่พบบ่อย และวิธีทดสอบก่อนขึ้นจริง",
        topics: ["STRIDE", "Credential stuffing", "Token theft", "BOLA", "Auth testing"],
        certs: ["secplus", "cissp", "oscp"],
      },
      {
        slug: "19-ha-scaling-dr", no: "19", title: "High Availability, Scaling และ Disaster Recovery", en: "Operating IAM",
        status: "planned",
        summary: "IdP ล่มคือทุกระบบล่ม: replicate session, cache JWKS, rotate key โดยไม่ตัดผู้ใช้",
        topics: ["Session store HA", "JWKS caching", "Key rollover", "Multi-region", "DR drill"],
        certs: ["cissp", "ccsp", "aws-sec"],
      },
      {
        slug: "20-iam-system-design", no: "20", title: "Enterprise IAM Platform — System Design", en: "IAM System Design",
        status: "planned", overview: "solo",
        summary: "ออกแบบ IAM platform ทั้งระบบแบบสัมภาษณ์ system design โดยใช้ Solo Empire เป็นโจทย์",
        topics: ["Requirements", "Component map", "Data model", "Scale & latency", "Trade-offs"],
        certs: ["cissp", "ccsp"],
      },
    ],
  },
];

/** Chapters that have a page. Key = chapter slug. */
export type ChapterContent = { flows: Record<string, unknown>; quiz: unknown[]; labs: number };

export const CONTENT: Record<string, ChapterContent> = {
  [OVERVIEW_SLUG]: { flows: ch00.FLOWS, quiz: ch00.QUIZ, labs: 4 },
  "12-machine-identity": { flows: ch12.FLOWS, quiz: ch12.QUIZ, labs: 2 },
};

/** Every chapter in curriculum order (by chapter number). */
export const allChapters = (): Chapter[] =>
  TRACKS.flatMap((t) => t.chapters).sort((a, b) => parseInt(a.no, 10) - parseInt(b.no, 10));

export function stats() {
  const open = Object.values(CONTENT);
  return {
    chapters: open.length,
    planned: allChapters().length,
    diagrams: open.reduce((n, c) => n + Object.keys(c.flows).length, 0),
    labs: open.reduce((n, c) => n + c.labs, 0),
    questions: open.reduce((n, c) => n + c.quiz.length, 0),
    certs: CERTS.length,
  };
}

export function neighbors(slug: string) {
  const list = allChapters();
  const i = list.findIndex((c) => c.slug === slug);
  return { prev: i > 0 ? list[i - 1] : null, next: i >= 0 && i < list.length - 1 ? list[i + 1] : null };
}

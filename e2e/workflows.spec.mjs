import { expect, test } from '@playwright/test';

// Workflows that need no backend, in a real browser (the dev server runs in local-demo mode, see playwright.config.mjs).
// Nothing leaves the machine: every request to another origin is blocked, and all inputs are made up.
test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', (route) => new URL(route.request().url()).origin === baseURL
    ? route.continue() : route.abort());
});

const verdict = (page, id) => page.locator(`#${id}`);

test.describe('/learn search and filter', () => {
  test('typing narrows the chapter list, a cert chip filters, clearing brings everything back', async ({ page }) => {
    await page.goto('/learn');
    const heading = page.locator('#learn .sec-head p');
    await expect(heading).toContainText('บทอ่านได้ จาก');
    const all = await page.locator('#learn .track h4, #learn .track .plan-t').count();
    expect(all).toBeGreaterThan(5);

    await page.getByRole('searchbox', { name: 'ค้นหาบทเรียน' }).fill('  JWT ');
    await expect(heading).toContainText('ตรงกับตัวกรอง');
    const jwt = await page.locator('#learn .track h4, #learn .track .plan-t').count();
    expect(jwt).toBeGreaterThan(0);
    expect(jwt).toBeLessThan(all);

    await page.getByRole('searchbox', { name: 'ค้นหาบทเรียน' }).fill('zzzz-no-such-lesson');
    await expect(page.getByText('ไม่มีบทที่ตรงกับตัวกรองนี้')).toBeVisible();
    await page.getByRole('button', { name: 'ล้างตัวกรอง' }).click();
    await expect(page.getByRole('searchbox', { name: 'ค้นหาบทเรียน' })).toHaveValue('');
    await expect(page.locator('#learn .track h4, #learn .track .plan-t')).toHaveCount(all);

    const chip = page.locator('fieldset.chips').getByRole('button', { name: 'CKS' });
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(heading).toContainText('ตรงกับตัวกรอง');
    await page.getByLabel('เฉพาะบทที่อ่านได้').check();
    await expect(page.locator('#learn .plan-list')).toHaveCount(0);
  });
});

test.describe('labs, from input to verdict', () => {
  test('JWT: sign, send as is, then break it three ways', async ({ page }) => {
    await page.goto('/learn/00-auth-architecture');
    await expect(page.locator('#jAlg')).toHaveText('ES256 · kid=k1');
    await page.getByRole('button', { name: 'เซ็นเป็น JWT' }).click();
    await expect(page.locator('#jToken .jh')).toBeVisible();
    await page.getByRole('button', { name: 'ส่งตามปกติ', exact: true }).first().click();
    await expect(verdict(page, 'jVerdict')).toContainText('200 OK  principal=user_001 tenant=company_001');
    await page.getByRole('button', { name: 'แก้ scope ใน payload เป็น invoice:approve' }).click();
    await expect(verdict(page, 'jVerdict')).toContainText('401 invalid_token (signature)');
    await page.getByRole('button', { name: 'เปลี่ยน alg เป็น none ตัดลายเซ็นทิ้ง' }).click();
    await expect(verdict(page, 'jVerdict')).toContainText('401 invalid_token (alg)');
    await page.getByRole('button', { name: 'ใช้ token ที่หมดอายุแล้ว' }).click();
    await expect(verdict(page, 'jVerdict')).toContainText('401 invalid_token (expired)');
  });

  test('ABAC: allowed, then denied for Staff, a large PO and the user\'s own PO', async ({ page }) => {
    await page.goto('/learn/00-auth-architecture');
    const lab = page.locator('#abacLab');
    await lab.scrollIntoViewIfNeeded();
    await expect(verdict(page, 'aVerdict')).toContainText('ALLOW');
    await lab.getByLabel('Staff').check();
    await expect(verdict(page, 'aVerdict')).toContainText('DENY: ต้องเป็น Manager');
    await lab.getByLabel('Manager').check();
    await page.locator('#aAmt').fill('105000');
    await expect(page.locator('#aAmtV')).toHaveText('฿105,000');
    await expect(verdict(page, 'aVerdict')).toContainText('เกินวงเงิน ฿100,000');
    await page.locator('#aAmt').fill('50000');
    await lab.getByLabel('เป็น PO ที่ผู้ใช้นี้สร้างเอง').check();
    await expect(verdict(page, 'aVerdict')).toContainText('อนุมัติของตัวเองไม่ได้');
  });

  test('ReBAC: access follows the relationship and goes when it is switched off', async ({ page }) => {
    await page.goto('/learn/00-auth-architecture');
    await expect(verdict(page, 'rVerdict')).toContainText('ALLOW: user:book เป็น viewer ของ document:D1');
    await page.locator('#rTuples label', { hasText: 'document:D1#parent@project:A' }).locator('input').uncheck();
    await expect(verdict(page, 'rVerdict')).toContainText('DENY: ไม่พบเส้นทางจาก user:book ไป document:D1');
    await page.locator('#rUser').selectOption('user:ann');
    await page.locator('#rObj').selectOption('document:D2');
    await expect(verdict(page, 'rVerdict')).toContainText('ALLOW');
  });

  test('HMAC: normal passes, a changed amount, a replay and a late request are refused', async ({ page }) => {
    // Signing is made slow, so a step that does not wait for it fails here rather than now and then.
    await page.addInitScript(() => {
      const sign = crypto.subtle.sign.bind(crypto.subtle);
      crypto.subtle.sign = async (...args) => { await new Promise((done) => setTimeout(done, 300)); return sign(...args); };
    });
    await page.goto('/learn/12-machine-identity');
    await expect(page.locator('#hVerdict')).toContainText('Request พร้อมส่ง');
    await page.getByRole('button', { name: 'ส่งตามปกติ', exact: true }).click();
    await expect(page.locator('#hVerdict')).toContainText('HTTP/1.1 201 Created');
    await page.getByRole('button', { name: 'สร้าง request ใหม่ + เซ็น' }).click();
    await expect(page.locator('#hVerdict')).toContainText('Request พร้อมส่ง'); // the new request is signed
    await page.getByRole('button', { name: 'มีคนแก้ amount ระหว่างทาง' }).click();
    await expect(page.locator('#hVerdict')).toContainText('invalid_signature');
    await page.getByRole('button', { name: 'ส่ง request เดิมซ้ำ (replay)' }).click();
    await expect(page.locator('#hVerdict')).toContainText('replayed_request');
    await page.getByRole('button', { name: 'สร้าง request ใหม่ + เซ็น' }).click();
    await expect(page.locator('#hVerdict')).toContainText('Request พร้อมส่ง'); // the new request is signed
    await page.getByRole('button', { name: 'ส่งถึงช้าไป 10 นาที' }).click();
    await expect(page.locator('#hVerdict')).toContainText('request_expired');
  });

  test('signature: sign, accepted as signed, refused when changed or forged', async ({ page }) => {
    await page.goto('/learn/12-machine-identity');
    await expect(page.locator('#sAlg')).not.toHaveText(/กำลัง/);
    await page.getByRole('button', { name: 'เซ็นด้วย Private Key' }).click();
    await expect(page.locator('#sSigOut')).toContainText('X-Signature: ');
    await page.getByRole('button', { name: 'ตรวจ request ตามที่ส่งมา' }).click();
    await expect(page.locator('#sVerdict')).toContainText('ลายเซ็นถูกต้อง');
    await page.getByRole('button', { name: 'แก้ amount เป็น 15000 แล้วตรวจ' }).click();
    await expect(page.locator('#sVerdict')).toContainText('ข้อความไม่ตรงกับที่เซ็น');
    await page.getByRole('button', { name: 'ผู้โจมตีเซ็นด้วย key ของตัวเอง' }).click();
    await expect(page.locator('#sVerdict')).toContainText('ลายเซ็นไม่ได้มาจาก private key ของ Billing');
  });
});

test.describe('links and sign-in', () => {
  test('the old /today link lands on /tasks', async ({ page }) => {
    await page.goto('/today');
    await expect(page).toHaveURL(/\/tasks$/);
    await expect(page.getByRole('main')).toBeVisible();
  });

  test('a visitor with no session is sent to sign in and sees the sign-in page', async ({ page, request, baseURL }) => {
    // The dev server runs in local-demo mode, where every loopback address is the owner. A request under a Host name
    // this site does not trust has no owner session, so it is what a visitor with no session gets.
    for (const path of ['/tasks', '/learn', '/finance', '/knowledge']) {
      const response = await request.get(`${baseURL}${path}`, { headers: { host: 'unlisted.example' }, maxRedirects: 0 });
      expect(response.status(), path).toBe(307);
      expect(new URL(response.headers().location, baseURL).pathname, path).toBe('/login');
    }
    // The page it lands on, in a browser: no menu, no data, the way to sign in or the reason it is not set up.
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ Solo Empire' })).toBeVisible();
    await expect(page.getByRole('status').or(page.getByRole('link', { name: 'เข้าสู่ระบบ' })).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'ออกจากระบบ' })).toHaveCount(0);
  });

  test('an unknown address shows the 404 page with a way home', async ({ page }) => {
    const response = await page.goto('/no-such-page');
    expect(response.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'ไม่พบหน้านี้' })).toBeVisible();
    await page.getByRole('link', { name: 'กลับหน้าแรก' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe('security headers', () => {
  for (const path of ['/login', '/learn', '/no-such-page', '/api/health']) {
    test(`${path} sends the four headers`, async ({ page }) => {
      const response = await page.goto(path);
      const headers = response.headers();
      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
      expect(headers['content-security-policy']).toBe("frame-ancestors 'none'");
      expect(headers['strict-transport-security']).toBe('max-age=31536000');
    });
  }
});

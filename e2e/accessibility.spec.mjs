import { expect, test } from '@playwright/test';
import axe from 'axe-core';

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', (route) => new URL(route.request().url()).origin === baseURL
    ? route.continue() : route.abort());
});

for (const viewport of [{ width: 375, height: 812 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
  test(`keyboard users can skip the menu at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/knowledge');
    await expect(page).toHaveTitle('คลังความรู้ · Solo Empire');

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'ข้ามไปยังเนื้อหาหลัก' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    await page.keyboard.press('Tab');
    const control = page.locator('main :focus');
    await expect(control).toHaveCount(1);
    await expect(control).toBeInViewport();
    // The control must not sit under the navigation: below the top bar, or beside the sidebar.
    const nav = await page.getByRole('navigation', { name: 'เมนูหลัก' }).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { bottom: r.bottom, right: r.right, sidebar: r.height > window.innerHeight * 0.8 };
    });
    const box = await control.evaluate((node) => { const r = node.getBoundingClientRect(); return { top: r.top, left: r.left }; });
    if (nav.sidebar) expect(box.left).toBeGreaterThanOrEqual(nav.right - 1);
    else expect(box.top).toBeGreaterThanOrEqual(nav.bottom - 1);

    const menu = page.getByRole('navigation', { name: 'เมนูหลัก' });
    const toggle = menu.getByRole('button', { name: 'เมนู', exact: true });
    if (await toggle.isVisible()) {
      await toggle.click();
      await expect(menu.getByRole('button', { name: 'ปิดเมนู', exact: true })).toHaveAttribute('aria-expanded', 'true');
    }
    await menu.getByRole('link', { name: 'เป้าหมาย', exact: true }).click();
    await expect(page).toHaveTitle('เป้าหมาย · Solo Empire');
    await expect(page.locator('next-route-announcer [role="alert"]')).toContainText('เป้าหมาย');
  });
}

for (const [path, brandName] of [
  ['/accounts', 'Solo Empire บัญชี'],
  ['/cloud', 'Cloud / PaaS independent extraction pilot'],
  ['/integrations', 'Solo Empire แอปและ API'],
  ['/knowledge', 'Solo Empire Knowledge'],
  ['/saas', 'Solo Empire SaaS ฟรี'],
]) {
  test(`module navigation and text are accessible on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    await expect(page.getByRole('main').getByRole('link', { name: brandName, exact: true })).toHaveAttribute('href', '/');
    await page.addScriptTag({ content: axe.source });
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run(document, { runOnly: ['label-content-name-mismatch', 'color-contrast'] });
      return result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }));
    });
    expect(violations).toEqual([]);
  });
}

test('Cloud keeps summary tiles in place when inventory loading fails', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let failRequests;
  const responsePending = new Promise((resolve) => { failRequests = resolve; });
  await page.route('**/api/cloud/v1/**', async (route) => {
    await responsePending;
    await route.fulfill({ status: 503, json: { error: { code: 'unavailable', message: 'Cloud API ยังไม่พร้อม' } } });
  });
  await page.goto('/cloud');
  const summary = page.getByRole('region', { name: 'สรุป cloud' });
  let initialTop;
  try {
    await expect(page.getByRole('status')).toContainText('กำลังอ่าน bounded inventory');
    initialTop = await summary.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
  } finally {
    failRequests();
  }
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Cloud API เชื่อมต่อไม่สำเร็จ');
  await expect(page.getByRole('button', { name: 'ลองอีกครั้ง' })).toBeEnabled();
  expect(await summary.evaluate((node) => node.getBoundingClientRect().top + window.scrollY)).toBe(initialTop);
});

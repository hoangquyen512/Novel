import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

const SHOT = path.join(__dirname, '..', 'qa', 'runs', 'screenshots');
fs.mkdirSync(SHOT, { recursive: true });

test.describe('Đọc truyện không cần tài khoản', () => {
  test('[TC-ACC-GUEST-001] a visitor goes from home to a chapter without any sign-in', async ({ page }) => {
    const calls: string[] = [];
    page.on('request', (request) => {
      if (/\/api\/v1\/(me|auth)\b/.test(request.url())) calls.push(request.url());
    });
    await page.goto('/');
    await expect(page.locator('body')).not.toContainText(/Đăng ký|Đăng nhập/);
    await page.getByTestId('home-new').getByTestId('home-story-gio-mat-bien').click();
    await expect(page.getByTestId('story-page')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/Đăng ký|Đăng nhập/);
    await page.locator('.chapters a').first().click();
    await expect(page.getByTestId('reader-page')).toContainText('Gió mát biển');
    await expect(page.getByTestId('reader-body')).not.toBeEmpty();
    expect(calls).toEqual([]);
    await page.screenshot({ path: path.join(SHOT, '03-guest-reader.png'), fullPage: true });
  });

  test('[TC-ACC-GUEST-002] registration and reader sign-in are gone, old links still land somewhere', async ({ page }) => {
    for (const route of ['/register', '/profile', '/forgot-password', '/reset-password', '/verify-email', '/become-author']) {
      await page.goto(route);
      expect(new URL(page.url()).pathname, route).toBe('/');
    }
    await page.goto('/login?next=/truyen-moi');
    await expect(page).toHaveURL(/\/admin\?next=%2Ftruyen-moi$/);
    await expect(page.locator('#loginForm')).toBeVisible();
    expect((await page.request.get('/account/login.html', { maxRedirects: 0 })).status()).toBe(302);
    for (const route of ['register', 'login', 'password/forgot', 'password/reset', 'email/verify']) {
      const response = await page.request.post(`/api/v1/auth/${route}`, {
        data: { email: 'author@qincomic.local', password: 'Password1', displayName: 'NguoiMoi' },
      });
      expect(response.status(), route).toBe(404);
    }
  });

  test('[TC-ACC-GUEST-003] a visitor can report an error without an account', async ({ page }) => {
    let sent: Record<string, string> | null = null;
    await page.route('**/api/feedback', async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ json: { ok: true, id: 'thu' } });
    });
    await page.goto('/truyen/gio-mat-bien');
    await page.getByTestId('nav-feedback').click();
    await page.getByTestId('feedback-message').fill('Chương 2 bị thiếu đoạn cuối.');
    await page.getByTestId('feedback-submit').click();
    await expect(page.getByTestId('feedback-result')).toContainText('Đã gửi');
    expect(sent).toMatchObject({ type: 'bug', message: 'Chương 2 bị thiếu đoạn cuối.' });
    expect(sent!.pageUrl).toContain('/truyen/gio-mat-bien');
    await page.screenshot({ path: path.join(SHOT, '08-feedback.png'), fullPage: true });
  });
});

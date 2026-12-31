import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';
import { fillAdminLogin } from './admin-login';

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

  test('[TC-ACC-GUEST-003] a visitor reports an error while the server wakes up, and the owner handles it', async ({ page }) => {
    const message = `Chương 2 bị thiếu đoạn cuối ${Date.now()}`;
    const ids: string[] = [];
    // Lần 1: máy chủ còn ngủ. Lần 2: đã lưu nhưng câu trả lời bị mất. Lần 3: gửi lại cùng mã.
    await page.route('**/api/v1/feedback', async (route) => {
      ids.push(route.request().postDataJSON().id);
      if (ids.length === 1) return route.fulfill({ status: 502, contentType: 'text/html', body: 'Bad Gateway' });
      if (ids.length === 2) {
        await route.fetch();
        return route.abort();
      }
      return route.continue();
    });
    await page.goto('/truyen/gio-mat-bien');
    await page.getByTestId('nav-feedback').click();
    await page.getByTestId('feedback-message').fill(message);
    await page.getByTestId('feedback-submit').click();
    await expect(page.getByTestId('feedback-result')).toContainText('Máy chủ đang khởi động');
    await expect(page.getByTestId('feedback-result')).toContainText('Đã gửi', { timeout: 15000 });
    await expect(page.getByTestId('feedback-message')).toHaveValue('');
    expect(new Set(ids).size).toBe(1);
    await page.screenshot({ path: path.join(SHOT, '08-feedback.png'), fullPage: true });

    await page.goto('/admin#logs');
    await fillAdminLogin(page);
    const log = page.locator('#feedbackList .log').filter({ hasText: message });
    await expect(log).toHaveCount(1);
    await expect(log).toContainText('/truyen/gio-mat-bien');
    await log.getByRole('button', { name: 'Đánh dấu đã xử lý' }).click();
    await expect(log).toContainText('Xử lý lúc');
  });
});

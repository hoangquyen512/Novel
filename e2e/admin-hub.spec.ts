import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fillAdminLogin, openAsOwner } from './admin-login';

const SHOT = path.join(__dirname, '..', 'qa', 'runs', 'screenshots');
fs.mkdirSync(SHOT, { recursive: true });

test.describe('Trang quản trị', () => {
  test('[TC-ADM-HUB-001] one sign-in opens create, manage, download and logs', async ({ page }) => {
    const failures: string[] = [];
    page.on('response', (response) => {
      if (response.status() >= 500) failures.push(`${response.status()} ${response.url()}`);
    });
    page.on('pageerror', (error) => failures.push(error.message));

    await page.goto('/admin');
    await fillAdminLogin(page);
    await expect(page.getByTestId('admin-stories')).toBeVisible();
    await expect(page.locator('.tabs button')).toHaveText(['Truyện', 'Log lỗi']);
    await page.screenshot({ path: path.join(SHOT, '12-admin-stories.png'), fullPage: true });

    await page.getByTestId('admin-create').click();
    await expect(page.getByTestId('story-genre').locator('option')).not.toHaveCount(1);
    await expect(page.getByTestId('publish-denied')).toBeHidden();
    await page.goto('/truyen-cua-toi');
    await expect(page.getByTestId('my-story-row').filter({ hasText: 'Gió mát biển' })).toBeVisible();
    await page.goto('/admin');
    await page.getByTestId('admin-tools').click();
    await expect(page.locator('#tabDownload')).toBeVisible();

    await page.goto('/admin#logs');
    await expect(page.locator('#feedbackList')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT, '13-admin-logs.png'), fullPage: true });
    await page.goto('/');
    await expect(page.getByTestId('nav-admin')).toBeVisible();
    expect(failures).toEqual([]);
  });

  test('[TC-ADM-GATE-001] visitors are asked to sign in, then land on the page they wanted', async ({ page, request }) => {
    for (const target of ['/tools', '/truyen-moi', '/truyen-cua-toi', '/sang-tac/gio-mat-bien', '/sang-tac/gio-mat-bien/nhap']) {
      const response = await request.get(target, { maxRedirects: 0 });
      expect(response.status(), target).toBe(302);
      expect(response.headers().location).toBe(`/admin?next=${encodeURIComponent(target)}`);
    }
    expect((await request.get('/api/story-info?url=https://example.com')).status()).toBe(401);
    expect((await request.get('/api/chapter?url=https://example.com')).status()).toBe(401);
    expect((await request.post('/api/parse-docx')).status()).toBe(401);
    expect((await request.get('/api/v1/stories/mine')).status()).toBe(401);
    expect((await request.post('/api/v1/internal/admin/session', { headers: { 'x-internal-admin': 'doan-bua' } })).status()).toBe(403);
    expect((await request.get('/api/admin/users')).status()).toBe(404);

    await openAsOwner(page, '/tools');
    await expect(page.locator('#tabDownload')).toBeVisible();
    expect((await page.request.get('/api/story-info')).status()).toBe(400);
  });

  test('[TC-ADM-GATE-002] wrong password stays out, and next never leaves the site', async ({ page }) => {
    await page.goto('/admin?next=https://example.com/lua-dao');
    await page.locator('#username').fill('admin');
    await page.locator('#password').fill('sai-mat-khau');
    await page.locator('#btnLogin').click();
    await expect(page.locator('#alertLogin')).toContainText('Sai tài khoản hoặc mật khẩu');
    await fillAdminLogin(page);
    await expect(page.getByTestId('admin-stories')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/admin');
  });

  test('[TC-ADM-GATE-003] signing out closes both the pages and the publishing API', async ({ page }) => {
    await openAsOwner(page, '/truyen-cua-toi');
    const cookie = (await page.context().cookies()).map((item) => `${item.name}=${item.value}`).join('; ');
    expect((await page.request.get('/api/v1/stories/mine')).status()).toBe(200);
    await page.goto('/admin');
    await page.locator('#btnLogout').click();
    await expect(page.locator('#loginForm')).toBeVisible();
    expect((await page.request.get('/api/v1/stories/mine')).status()).toBe(401);
    expect((await page.request.get('/api/v1/stories/mine', { headers: { cookie } })).status()).toBe(401);
    await page.goto('/tools');
    await expect(page).toHaveURL(/\/admin\?next=/);
  });

  test('[TC-ADM-NAME-001] the owner can change the author name shown on stories', async ({ page }) => {
    await page.goto('/admin');
    await fillAdminLogin(page);
    const name = page.getByTestId('admin-pen-name');
    await expect(name).not.toHaveValue('');
    const before = await name.inputValue();
    const after = `Qin_${Date.now()}`;
    for (const value of [after, before]) {
      await name.fill(value);
      await page.getByRole('button', { name: 'Lưu tên' }).click();
      await expect(page.locator('#alertPen')).toContainText('Đã lưu');
      await page.reload();
      await expect(name).toHaveValue(value);
    }
    await name.fill('DocGiaDemo');
    await page.getByRole('button', { name: 'Lưu tên' }).click();
    await expect(page.locator('#alertPen')).toContainText('đã được sử dụng');
  });
});

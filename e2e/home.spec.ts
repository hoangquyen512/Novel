import { expect, test, type Page, type Response } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const SHOT = path.join(__dirname, '..', 'qa', 'runs', 'screenshots');
fs.mkdirSync(SHOT, { recursive: true });

function watchHttp(page: Page) {
  const bad: string[] = [];
  page.on('response', (res: Response) => {
    const status = res.status();
    if (status === 400 || status >= 500) bad.push(`${status} ${res.url()}`);
  });
  return bad;
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(SHOT, `${name}.png`), fullPage: true });
}

test.describe('DIS-HOME adversarial', () => {
  test('[TC-DIS-HOME-006] public HTML contains catalog stories before extra clicks', async ({ page, request }) => {
    const bad = watchHttp(page);
    const html = await (await request.get('/')).text();
    expect(html).toContain('Gió mát biển');
    expect(html).not.toContain('Nhật ký riêng');
    expect(html).not.toContain('Đã xóa mềm');
    await page.goto('/');
    await expect(page.getByTestId('home-new').getByTestId('story-card-title').first()).toHaveText('Bóng tối sâu');
    await expect(page.getByTestId('home-trending').getByTestId('story-card-title').first()).toHaveText('Bóng tối sâu');
    await expect(page.getByTestId('home-updated').getByTestId('story-card-title')).toHaveCount(3);
    await expect(page.getByText('Banner đã tắt')).toHaveCount(0);
    await expect(page.getByTestId('home-banner')).toContainText('Tuần lễ truyện biển');
    await expect(page.getByTestId('home-continue')).toHaveCount(0);
    expect(bad).toEqual([]);
    await shot(page, '10-home-guest');
  });

  test('[TC-DIS-HOME-005] continue reading is for the logged-in reader and skips removed stories', async ({ page }) => {
    const bad = watchHttp(page);
    await page.goto('/login');
    await page.getByTestId('login-email').fill('reader@qincomic.local');
    await page.getByTestId('login-password').fill('Password1');
    await page.getByTestId('login-submit').click();
    await expect(page.getByTestId('home-continue-gio-mat-bien')).toBeVisible();
    await expect(page.getByTestId('home-continue-gio-mat-bien')).toContainText('Đang đọc chương 2');
    await expect(page.getByText('Đã xóa mềm')).toHaveCount(0);
    expect(bad).toEqual([]);
    await shot(page, '12-home-continue');
  });

  test('[TC-DIS-HOME-001] see more, genre entry and empty genre stay on real data', async ({ page }) => {
    const bad = watchHttp(page);
    await page.goto('/');
    await page.getByTestId('home-more-new').click();
    await expect(page.getByTestId('home-section-page')).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('heading', { name: 'Truyện mới' })).toBeVisible();
    await expect(page.getByTestId('home-section-grid').getByTestId('story-card-title').first()).toHaveText('Bóng tối sâu');
    await page.goto('/the-loai/co-trang');
    await expect(page.getByTestId('genre-empty')).toBeVisible();
    await page.goto('/the-loai/hien-dai');
    await expect(page.getByTestId('home-story-gio-mat-bien')).toBeVisible();
    await page.getByTestId('home-story-gio-mat-bien').click();
    await expect(page.getByTestId('story-detail-page')).toContainText('Gió mát biển');
    expect(bad).toEqual([]);
    await shot(page, '13-home-story-detail');
  });

  test('[TC-DIS-HOME-007] bad section does not 500', async ({ request }) => {
    const home = await request.get('/api/v1/home');
    expect(home.status()).toBe(200);
    expect(home.headers()['cache-control']).toContain('s-maxage=30');

    const guestProgress = await request.get('/api/v1/me/continue-reading');
    expect(guestProgress.status()).toBe(401);

    const badSection = await request.get('/api/v1/discovery/sections/nope');
    expect(badSection.status()).toBe(400);
    const problem = await badSection.json();
    expect(problem.code).toBe('VALIDATION_FAILED');

    const weirdPage = await request.get('/api/v1/stories?page=abc');
    expect(weirdPage.status()).toBe(200);
  });

  test('[TC-DIS-HOME-UI] mobile home has no horizontal page overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await shot(page, '14-home-mobile');
  });
});

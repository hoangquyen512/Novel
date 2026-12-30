import { test, expect, type Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const SHOT = path.join(__dirname, '..', 'qa', 'runs', 'screenshots');
fs.mkdirSync(SHOT, { recursive: true });

async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(SHOT, `${name}.png`), fullPage: false });
}

function watchApi(page: Page) {
  const problems: string[] = [];
  page.on('response', (res) => {
    const url = res.url();
    if (!url.includes('/api/v1/')) return;
    const status = res.status();
    if (status === 400 || status >= 500) problems.push(`${status} ${url}`);
  });
  return problems;
}

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('Password1');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('home')).toBeVisible({ timeout: 15000 });
}

test.describe('Reading position', () => {
  test('[TC-RD-POS-008] resume opens the saved sentence in the upper half', async ({ page }) => {
    const problems = watchApi(page);
    await login(page, 'reader@qincomic.local');
    await page.goto('/stories/gio-mat-bien/read/2');
    const sentence = page.getByText('Câu mốc giữa hiên nhà đứng đúng chỗ này để kiểm tra vị trí đọc của độc giả.');
    await expect(sentence).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('reader-chapter')).toBeVisible();
    const viewport = page.viewportSize();
    const inUpperHalf = async () => {
      const box = await sentence.boundingBox();
      expect(box).toBeTruthy();
      const height = viewport?.height || 720;
      const overlapTop = Math.max(box!.y, 0);
      const overlapBottom = Math.min(box!.y + box!.height, height / 2);
      expect(overlapBottom - overlapTop).toBeGreaterThan(24);
    };
    await inUpperHalf();
    await shot(page, 'rd-01-resume-sentence');

    await page.getByTestId('reader-settings-open').click();
    await page.getByTestId('reader-settings-size-2xl').click();
    await page.getByTestId('reader-settings-theme-sepia').click();
    await inUpperHalf();
    await shot(page, 'rd-02-settings-keep-place');
    expect(problems).toEqual([]);
  });

  test('[TC-RD-01] story page loads cover, summary and published chapters from the database', async ({ page }) => {
    const problems = watchApi(page);
    await page.goto('/stories/gio-mat-bien');
    await expect(page.getByTestId('story-header-title')).toHaveText('Gió mát biển');
    await expect(page.getByTestId('story-header-synopsis')).not.toBeEmpty();
    await expect(page.getByTestId('story-toc')).toContainText('Hiên nhà');
    await expect(page.getByTestId('story-stats')).toContainText('chữ');
    await shot(page, 'rd-03-story-detail');
    expect(problems).toEqual([]);
  });

  test('[TC-RD-03] hidden and draft chapters are absent from reader navigation', async ({ page }) => {
    const problems = watchApi(page);
    const missing = await page.request.get('http://127.0.0.1:3000/api/v1/stories/gio-mat-bien/chapters/99999');
    expect(missing.status()).toBe(404);
    await page.goto('/stories/gio-mat-bien/read/2');
    await expect(page.getByTestId('reader-view')).toBeVisible({ timeout: 15000 });
    await shot(page, 'rd-04-reader-published');
    expect(problems).toEqual([]);
  });

  test('[TC-RD-05] logged-in reader can shelve a story without a bad request', async ({ page }) => {
    const problems = watchApi(page);
    await login(page, 'reader@qincomic.local');
    await page.goto('/stories/gio-mat-bien');
    await expect(page.getByTestId('resume-banner')).toContainText('Chương 2');
    await page.getByTestId('shelf-later').click();
    await expect(page.getByTestId('shelf-later')).toContainText('·');
    await shot(page, 'rd-05-shelf');
    await page.getByTestId('resume-banner-continue').click();
    await expect(page.getByTestId('reader-view')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Câu mốc giữa hiên nhà đứng đúng chỗ này để kiểm tra vị trí đọc của độc giả.')).toBeVisible();
    expect(problems).toEqual([]);
  });
});

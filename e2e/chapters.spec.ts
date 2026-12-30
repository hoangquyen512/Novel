import { test, expect } from '@playwright/test';
import * as path from 'path';

const { renderStoryPage } = require('../home-render.js');
const SHOT = path.join(__dirname, '..', 'qa', 'runs', 'screenshots');

const NAMES = { 7: 'Đêm Trăng', 77: 'Hiên nhà', 118: 'Ngoại Truyện (1)', 119: 'Ngoại Truyện (2)' };

/** Truyện mẫu 120 chương, dựng bằng đúng mã dựng trang truyện của server. */
async function openStory(page, { named = true, reading = 0 } = {}) {
  const html = renderStoryPage({
    slug: 'truyen-dai',
    title: 'Truyện dài',
    status: 'ongoing',
    authorDisplayName: 'QinComic',
    coverUrl: '/assets/brand/qincomic-logo.png',
    publishedChapters: Array.from({ length: 120 }, (_, index) => ({
      number: index + 1,
      title: (named && NAMES[index + 1]) || `Chương ${index + 1}`,
      wordCount: 1500,
    })),
  });
  await page.route('**/truyen/truyen-dai', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  await page.route('**/truyen/truyen-dai/chuong/*', (route) => route.fulfill({ contentType: 'text/html', body: 'chương' }));
  if (reading) {
    await page.goto('/');
    await page.evaluate((number) => QinAuth.saveReading('truyen-dai', number), reading);
  }
  await page.goto('/truyen/truyen-dai');
}

test.describe('Danh sách chương', () => {
  test('[TC-RD-CHAPTERS-001] long lists open by group of 50 and can be reversed', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openStory(page);
    const rows = page.locator('#chapterList li:visible');
    await expect(rows).toHaveCount(50);
    await page.getByRole('button', { name: '101–120' }).click();
    await expect(rows).toHaveCount(20);
    await expect(rows.first()).toContainText('Chương 101');
    await expect(page.getByTestId('chapter-more')).toBeHidden();
    await page.getByTestId('chapter-reverse').click();
    await expect(rows.first()).toContainText('Chương 120');
    await page.getByTestId('chapter-more').click();
    await expect(rows.first()).toContainText('Chương 70');
    await expect(rows.first().locator('a')).toBeFocused();
    const height = await rows.first().locator('a').evaluate((link) => link.getBoundingClientRect().height);
    expect(height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('[TC-RD-CHAPTERS-002] find a chapter by number or by name without accents', async ({ page }) => {
    await openStory(page);
    const rows = page.locator('#chapterList li:visible');
    const query = page.getByTestId('chapter-query');
    await query.fill('ngoai truyen');
    await expect(rows).toHaveCount(2);
    await query.fill('khong co ten nay');
    await expect(page.locator('#chapterStatus')).toContainText('Không có chương nào khớp');
    await query.fill('');
    await expect(rows).toHaveCount(50);
    await query.fill('chương 11');
    await expect(rows).toHaveCount(11);
    await query.press('Enter');
    await expect(page).toHaveURL(/\/truyen\/truyen-dai\/chuong\/11$/);
  });

  test('[TC-RD-CHAPTERS-003] the list opens at the chapter being read', async ({ page }) => {
    await openStory(page, { reading: 77 });
    await expect(page.getByTestId('story-read')).toHaveText('Đọc tiếp chương 77');
    await expect(page.getByTestId('story-read')).toHaveAttribute('href', /\/chuong\/77$/);
    await expect(page.getByTestId('story-read-second')).toHaveText('Đọc từ đầu');
    await expect(page.getByTestId('story-read-second')).toHaveAttribute('href', /\/chuong\/1$/);
    await expect(page.locator('#chapterList a[aria-current]')).toBeVisible();
    await expect(page.locator('#chapterList a[aria-current]')).toContainText('Đang đọc');
    await page.screenshot({ path: path.join(SHOT, '23-chapters-desktop.png') });
  });

  test('[TC-RD-CHAPTERS-004] number-only stories show number tiles that still say "Chương"', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openStory(page, { named: false, reading: 12 });
    await expect(page.locator('#chapterList')).toHaveClass(/chapters-tiles/);
    await expect(page.getByRole('link', { name: 'Chương 12 Đang đọc' })).toBeVisible();
    const box = await page.locator('#chapterList a').first().boundingBox();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: path.join(SHOT, '24-chapters-tiles-mobile.png'), fullPage: true });
  });
});

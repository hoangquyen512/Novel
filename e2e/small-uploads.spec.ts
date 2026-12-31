import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'crypto';
import * as path from 'path';
import { buildDocx } from '../apps/api/test/docx-fixture';
import { openAsOwner } from './admin-login';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const sharp = require('../apps/api/node_modules/sharp');

const SHOT = path.join(__dirname, '..', 'qa', 'runs', 'screenshots');
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const BODY = 'Đoạn văn này đủ dài hơn năm mươi ký tự để chương được phép đăng công khai trên trang.';
const LIMIT = 700000;

const wordFile = (lines: string[]) => ({ name: 'Truyện thử.docx', mimeType: DOCX, buffer: buildDocx(lines.map((text) => ({ text }))) });

/** Trang đặt ở nơi chỉ nhận yêu cầu nhỏ, như Vercel. */
async function limitUploads(page: Page) {
  await page.route('**/account/site.js', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: `window.QIN_SITE = { uploadLimit: ${LIMIT} };` }),
  );
}

test.describe('Đăng truyện ở nơi giới hạn cỡ file', () => {
  test('[TC-PUB-LIMIT-001] a Word file over the limit is refused at once, with a way to the page that takes it', async ({ page }) => {
    await limitUploads(page);
    await page.setViewportSize({ width: 390, height: 844 });
    const uploads: string[] = [];
    page.on('request', (request) => request.url().includes('/publishing') && uploads.push(request.url()));
    await openAsOwner(page, '/truyen-moi');
    await page.getByTestId('publish-file').setInputFiles({ name: 'Rất dài.docx', mimeType: DOCX, buffer: randomBytes(LIMIT + 200000) });
    await expect(page.getByTestId('split-status')).toContainText('nặng 0,9MB, trang này nhận tối đa 0,7MB');
    await expect(page.getByTestId('open-large-upload')).toHaveAttribute('href', '/render/truyen-moi');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    expect(uploads).toEqual([]);
    await page.screenshot({ path: path.join(SHOT, '14-file-too-large.png') });
  });

  test('[TC-PUB-LIMIT-002] a heavy photo is trimmed to cover size, and a sleeping server only delays the upload', async ({ page }) => {
    await limitUploads(page);
    const photo = await sharp(randomBytes(1200 * 1000 * 3), { raw: { width: 1200, height: 1000, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
    expect(photo.length).toBeGreaterThan(LIMIT);
    let previews = 0;
    await page.route('**/api/v1/publishing/preview', (route) => {
      previews += 1;
      if (previews > 1) return route.continue();
      return route.fulfill({ status: 502, headers: { 'x-render-routing': 'no-deploy' }, contentType: 'text/html', body: 'Bad Gateway' });
    });
    await openAsOwner(page, '/truyen-moi');
    await expect(page.getByTestId('story-genre').locator('option')).not.toHaveCount(1);
    const title = `Truyện bìa nặng ${Date.now()}`;
    await page.getByTestId('publish-file').setInputFiles(wordFile([title, 'Chương 1: Mở đầu', BODY]));
    await expect(page.getByTestId('split-status')).toContainText('Đã tách 1 chương', { timeout: 15000 });
    expect(previews).toBe(2);
    await page.getByTestId('story-genre').selectOption({ index: 1 });
    await page.locator('#cover').setInputFiles({ name: 'anh.jpg', mimeType: 'image/jpeg', buffer: photo });
    // Ảnh gốc đã vượt giới hạn, nên đăng được nghĩa là ảnh đã được cắt nhỏ trước khi gửi.
    await page.getByTestId('publish-submit').click();
    await expect(page.getByTestId('publish-done')).toBeVisible({ timeout: 30000 });

    const slug = (await page.getByTestId('publish-read').getAttribute('href'))!.split('/').pop()!;
    const story = await (await page.request.get(`/api/v1/stories/${slug}`)).json();
    const { csrfToken } = await (await page.request.get('/api/v1/auth/csrf')).json();
    expect((await page.request.delete(`/api/v1/stories/${slug}`, { headers: { 'X-CSRF-Token': csrfToken } })).ok()).toBeTruthy();
    expect(story.hasCover).toBe(true);
  });
});

import { test, expect, type Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { buildDocx } from '../apps/api/test/docx-fixture';
import { openAsOwner as openOwnerPage } from './admin-login';

const SHOT = path.join(__dirname, '..', 'qa', 'runs', 'screenshots');
fs.mkdirSync(SHOT, { recursive: true });

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const BODY = 'Đoạn văn này đủ dài hơn năm mươi ký tự để chương được phép đăng công khai trên trang.';

const wordFile = (lines: string[], name = 'Truyện thử.docx') => ({
  name,
  mimeType: DOCX,
  buffer: buildDocx(lines.map((text) => ({ text }))),
});

let published: string | null = null;

async function openAsOwner(page: Page) {
  await openOwnerPage(page, '/truyen-moi');
  await expect(page.getByTestId('story-genre').locator('option')).not.toHaveCount(1);
}

test.describe('Tạo truyện từ file Word', () => {
  // Truyện thử là truyện công khai: không xóa thì nó chiếm đầu trang chủ và làm hỏng các spec khác.
  test.afterEach(async ({ page }) => {
    const href = await page.getByTestId('publish-read').getAttribute('href', { timeout: 1000 }).catch(() => published);
    published = null;
    if (!href) return;
    const { csrfToken } = await (await page.request.get('/api/v1/auth/csrf')).json();
    const removed = await page.request.delete(`/api/v1/stories/${href.split('/').pop()}`, { headers: { 'X-CSRF-Token': csrfToken } });
    expect(removed.ok()).toBeTruthy();
  });

  test('[TC-PUB-UI-001] one Word file becomes a public story', async ({ page, browser, baseURL }) => {
    const title = `Truyện e2e ${Date.now()}`;
    await openAsOwner(page);
    await page.getByTestId('publish-file').setInputFiles(
      wordFile([title, 'Chương 1: Gặp gỡ', BODY, 'Chương 1: Chia xa', BODY, 'Chương 3: Bỏ qua', BODY]),
    );
    await expect(page.getByTestId('split-status')).toContainText('Đã tách 3 chương', { timeout: 30000 });
    await expect(page.getByTestId('story-title')).toHaveValue(title);
    await expect(page.getByTestId('split-notes')).toContainText('Trùng số chương: 1');

    await page.getByTestId('publish-submit').click();
    await expect(page.getByTestId('publish-error')).toContainText('trùng số');

    const rows = page.getByTestId('split-chapter');
    await rows.nth(1).getByLabel('Số chương').fill('2');
    await rows.nth(1).getByLabel('Tên chương').fill('Chia xa ở bến');
    await rows.nth(2).getByRole('checkbox').uncheck();
    await expect(page.getByTestId('split-notes').locator('li')).toHaveCount(0);

    await page.getByTestId('publish-submit').click();
    await expect(page.getByTestId('publish-error')).toContainText('thể loại');
    await expect(page.getByTestId('story-genre').locator('option')).toHaveText(['Chọn thể loại', 'Cổ trang', 'Hiện đại']);
    await expect(page.getByLabel('Độ tuổi')).toHaveCount(0);
    await page.getByTestId('story-genre').selectOption({ label: 'Cổ trang' });
    await page.screenshot({ path: path.join(SHOT, '30-publish-review.png'), fullPage: true });
    await page.getByTestId('publish-submit').click();
    await expect(page.getByTestId('publish-done')).toContainText('2 chương đang công khai', { timeout: 30000 });
    const href = await page.getByTestId('publish-read').getAttribute('href');
    published = href;

    const guest = await browser.newContext({ baseURL });
    const reader = await guest.newPage();
    await reader.goto(href!);
    await expect(reader.locator('body')).toContainText(title);
    await expect(reader.locator('body')).toContainText('Chia xa ở bến');
    await expect(reader.locator('body')).not.toContainText('Bỏ qua');
    await reader.screenshot({ path: path.join(SHOT, '31-published-story.png'), fullPage: true });
    await guest.close();
  });

  test('[TC-PUB-UI-002] text before chapter one is kept only when chosen, short chapters stay draft', async ({ page }) => {
    await openAsOwner(page);
    await page.getByTestId('publish-file').setInputFiles(
      wordFile([`Truyện nháp ${Date.now()}`, 'Lời tác giả viết trước chương đầu, dài hơn một dòng tên truyện.', 'Chương 1: Một', BODY, 'Chương 2: Hai', 'Ngắn quá.']),
    );
    await expect(page.getByTestId('split-status')).toContainText('Đã tách 2 chương', { timeout: 30000 });
    await expect(page.getByTestId('split-notes')).toContainText('1 chương dưới 50 ký tự');
    await page.getByTestId('include-preamble').check();
    await page.getByTestId('story-genre').selectOption({ index: 1 });
    await page.getByTestId('publish-submit').click();
    await expect(page.getByTestId('publish-done')).toContainText('1 chương đang công khai', { timeout: 30000 });
    await expect(page.getByTestId('publish-done')).toContainText('1 chương quá ngắn được lưu nháp');
    const href = await page.getByTestId('publish-read').getAttribute('href');
    published = href;
    await page.goto(`${href}/chuong/1`);
    await expect(page.locator('body')).toContainText('Lời tác giả viết trước chương đầu');
  });

  test('[TC-PUB-UI-003] wrong and broken files say what to do', async ({ page }) => {
    await openAsOwner(page);
    await page.getByTestId('publish-submit').click();
    await expect(page.getByTestId('publish-error')).toContainText('Chưa có file Word');
    await page.getByTestId('publish-file').setInputFiles({ name: 'cu.doc', mimeType: 'application/msword', buffer: Buffer.from('x') });
    await expect(page.getByTestId('split-status')).toContainText('lưu lại thành .docx');
    await page.getByTestId('publish-file').setInputFiles({ name: 'hong.docx', mimeType: DOCX, buffer: Buffer.from('không phải zip') });
    await expect(page.getByTestId('split-status')).toContainText('File có thể bị hỏng');
    await page.getByTestId('publish-file').setInputFiles(wordFile([BODY, BODY]));
    await expect(page.getByTestId('split-notes')).toContainText('cả file sẽ là một chương', { timeout: 30000 });
  });

  test('[TC-PUB-UI-005] the finished story can take more chapters from another Word file', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openAsOwner(page);
    await page.getByTestId('publish-file').setInputFiles(wordFile([`Truyện nối ${Date.now()}`, 'Chương 1: Một', BODY]));
    await expect(page.getByTestId('split-status')).toContainText('Đã tách 1 chương', { timeout: 30000 });
    await page.getByTestId('story-genre').selectOption({ index: 1 });
    await page.getByTestId('publish-submit').click();
    await expect(page.getByTestId('publish-done')).toBeVisible({ timeout: 30000 });
    published = await page.getByTestId('publish-read').getAttribute('href');

    await page.getByTestId('publish-edit').click();
    await expect(page.getByTestId('studio-chapter-list')).toContainText('Chương 1');
    await expect(page.getByTestId('studio-genre').locator('option:checked')).toHaveText('Cổ trang');
    await page.getByTestId('studio-genre').selectOption({ label: 'Hiện đại' });
    await expect(page.locator('#ok')).toHaveText('Đã đổi thể loại thành Hiện đại.');
    await page.reload();
    await expect(page.getByTestId('studio-genre').locator('option:checked')).toHaveText('Hiện đại');
    await page.getByTestId('studio-import-link').click();
    await page.getByTestId('import-file').setInputFiles(wordFile(['Chương 2: Hai', BODY], 'phan-2.docx'));
    await page.getByTestId('import-confirm').click({ timeout: 30000 });
    await expect(page.getByTestId('import-done')).toContainText('Đã thêm 1 chương mới', { timeout: 30000 });
    await page.goto(published!);
    await expect(page.locator('body')).toContainText('Hai');
    expect(errors).toEqual([]);
  });

  test('[TC-PUB-UI-004] phone layout keeps the publish button in reach', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openAsOwner(page);
    await page.getByTestId('publish-file').setInputFiles(wordFile(['Chương 1: Một', BODY, 'Chương 2: Hai', BODY]));
    await expect(page.getByTestId('split-status')).toContainText('Đã tách 2 chương', { timeout: 30000 });
    await expect(page.getByTestId('publish-submit')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: path.join(SHOT, '32-publish-mobile.png'), fullPage: true });
  });
});

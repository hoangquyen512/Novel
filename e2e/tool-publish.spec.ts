import { test, expect, type Page } from '@playwright/test';
import * as fs from 'fs';
import { buildDocx } from '../apps/api/test/docx-fixture';
import { openAsOwner } from './admin-login';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const LINE = 'Lăng Hàn Dạ nhìn Bạch Vân Phi thật lâu rồi mới chậm rãi gật đầu, không nói thêm một lời nào.';
const CHAPTERS = ['Chương 1: Gặp gỡ', LINE, 'Chương 2: Chia xa', LINE];

let slug = '';

/** Đọc file Word ở trang Đổi ver rồi điền tên gốc của hai nhân vật. */
async function openVersionStep(page: Page, title: string) {
  await openAsOwner(page, '/tools');
  await page.locator('#sourceDocx').click();
  await page.locator('#docxFile').setInputFiles({ name: `${title}.docx`, mimeType: DOCX, buffer: buildDocx(CHAPTERS.map((text) => ({ text }))) });
  await page.locator('#btnParseDocx').click();
  await expect(page.locator('#panelVersion')).toBeVisible();
  await expect(page.getByTestId('tool-publish-after')).toBeChecked();
  await page.locator('#congOld').fill('Lăng Hàn Dạ');
  await page.locator('#thuOld').fill('Bạch Vân Phi');
}

async function rememberSlug(page: Page) {
  slug = (await page.getByTestId('tool-publish-read').getAttribute('href'))!.split('/').pop()!;
  return slug;
}

test.describe('Đổi ver rồi đăng truyện', () => {
  test.afterEach(async ({ page }) => {
    if (!slug) return;
    const { csrfToken } = await (await page.request.get('/api/v1/auth/csrf')).json();
    await page.request.delete(`/api/v1/stories/${slug}`, { headers: { 'X-CSRF-Token': csrfToken } });
    slug = '';
  });

  test('[TC-CHANGE-PUB-001] renaming publishes the story, renaming again updates the same story', async ({ page, browser, baseURL }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const downloads: string[] = [];
    page.on('download', (download) => downloads.push(download.suggestedFilename()));
    const title = `Truyện đổi ver ${Date.now()}`;
    await openVersionStep(page, title);
    await expect(page.getByTestId('tool-publish-title')).toHaveValue(title);

    const apply = page.locator('#btnApplyVersion');
    await expect(apply).toHaveText('Đổi ver và đăng truyện');
    await apply.click();
    await expect(page.locator('#alertVersion')).toContainText('Chọn thể loại');
    await expect(page.getByTestId('tool-publish-genre')).toBeFocused();

    await page.getByTestId('tool-publish-genre').selectOption({ label: 'Cổ trang' });
    await apply.click();
    const result = page.getByTestId('tool-publish-result');
    await expect(result).toContainText(`Đã đăng “${title}”`, { timeout: 30000 });
    await expect(result).toContainText('2 chương đang công khai.');
    const first = await rememberSlug(page);
    expect(downloads).toEqual([]);

    const guest = await (await browser.newContext({ baseURL })).newPage();
    await guest.goto(`/truyen/${first}`);
    await expect(guest.locator('h1')).toHaveText(title);
    await guest.goto(`/truyen/${first}/chuong/2`);
    await expect(guest.locator('h1')).toHaveText('Chương 2: Chia xa');
    await expect(guest.getByTestId('reader-body')).toContainText('Vương Nhất Bác nhìn Tiêu Chiến thật lâu');
    await expect(guest.getByTestId('reader-body')).not.toContainText('Lăng');

    // Đổi lại lần nữa: cùng một truyện, không có bản thứ hai.
    await expect(apply).toHaveText('Đổi ver lại và cập nhật truyện');
    await page.locator('#keepNames').fill('Bạch Vân Phi');
    await page.getByTestId('tool-publish-title').fill(`${title} mới`);
    await apply.click();
    await expect(result).toContainText(`Đã cập nhật “${title} mới”`, { timeout: 30000 });
    expect(await rememberSlug(page)).toBe(first);
    await guest.reload();
    await expect(guest.getByTestId('reader-body')).toContainText('Vương Nhất Bác nhìn Bạch Vân Phi');
    const mine = await (await page.request.get('/api/v1/stories/mine')).json();
    expect(mine.items.filter((item: { title: string; deletedAt: string | null }) => item.title.startsWith(title) && !item.deletedAt)).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test('[TC-CHANGE-PUB-002] unticking keeps the old way: only the HTML file', async ({ page }) => {
    const title = `Truyện chỉ tải ${Date.now()}`;
    await openVersionStep(page, title);
    await page.getByTestId('tool-publish-after').uncheck();
    await expect(page.getByTestId('tool-publish-title')).toBeHidden();
    const apply = page.locator('#btnApplyVersion');
    await expect(apply).toHaveText('Đổi ver và tải HTML');
    const [download] = await Promise.all([page.waitForEvent('download'), apply.click()]);
    expect(download.suggestedFilename()).toBe(`${title}_BJYX.html`);
    const html = fs.readFileSync(await download.path(), 'utf8');
    expect(html).toContain('Vương Nhất Bác nhìn Tiêu Chiến');
    const mine = await (await page.request.get('/api/v1/stories/mine')).json();
    expect(mine.items.some((item: { title: string }) => item.title === title)).toBe(false);
  });

  test('[TC-CHANGE-PUB-003] a failed upload can be sent again without renaming again or doubling the story', async ({ page }) => {
    const title = `Truyện đăng lại ${Date.now()}`;
    await openVersionStep(page, title);
    await page.getByTestId('tool-publish-genre').selectOption({ index: 1 });
    const keys: string[] = [];
    // Lần đầu: máy chủ đã đăng xong nhưng câu trả lời bị mất giữa đường.
    await page.route('**/api/v1/publishing/text', async (route) => {
      keys.push(route.request().headers()['idempotency-key']);
      if (keys.length > 1) return route.continue();
      await route.fetch();
      return route.abort();
    });
    await page.locator('#btnApplyVersion').click();
    const result = page.getByTestId('tool-publish-result');
    await expect(result).toContainText('chưa đăng được', { timeout: 30000 });
    await expect(page.getByRole('button', { name: 'Tải file HTML' })).toBeEnabled();
    await page.getByRole('button', { name: 'Đăng lại' }).click();
    await expect(result).toContainText(`Đã đăng “${title}”`, { timeout: 30000 });
    await rememberSlug(page);
    expect(keys[1]).toBe(keys[0]);
    const mine = await (await page.request.get('/api/v1/stories/mine')).json();
    expect(mine.items.filter((item: { title: string }) => item.title === title)).toHaveLength(1);
  });

  test('[TC-CHANGE-PUB-004] the tool still renames when publishing is not connected', async ({ page }) => {
    await page.route('**/api/v1/genres', (route) => route.fulfill({ status: 502, json: { detail: 'API chưa chạy.' } }));
    await openAsOwner(page, '/tools');
    await page.locator('#sourceDocx').click();
    await page.locator('#docxFile').setInputFiles({ name: 'Thử.docx', mimeType: DOCX, buffer: buildDocx(CHAPTERS.map((text) => ({ text }))) });
    await page.locator('#btnParseDocx').click();
    await expect(page.getByTestId('tool-publish-note')).toContainText('Chưa nối được với phần đăng truyện');
    await expect(page.getByTestId('tool-publish-after')).toBeDisabled();
    await page.locator('#congOld').fill('Lăng Hàn Dạ');
    await page.locator('#thuOld').fill('Bạch Vân Phi');
    await Promise.all([page.waitForEvent('download'), page.locator('#btnApplyVersion').click()]);
  });
});

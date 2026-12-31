import { test, expect, type Page } from '@playwright/test';
import * as fs from 'fs';
import { buildDocx } from '../apps/api/test/docx-fixture';
import { openAsOwner } from './admin-login';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const LINE = 'Lăng Hàn Dạ nhìn Bạch Vân Phi thật lâu rồi mới chậm rãi gật đầu, không nói thêm một lời nào.';
// "Phi ca" là cách gọi tắt mà bước đổi ver không tự đổi, để bước kiểm duyệt tìm ra
const CHAPTERS = ['Chương 1: Gặp gỡ', LINE, 'Chương 2: Chia xa', LINE, 'Từ xa, cậu khẽ gọi Phi ca một tiếng.', 'A Ngốc chạy tới.'];

let slug = '';

/** Đọc file Word ở trang Đổi ver, điền tên gốc của hai nhân vật rồi đổi ver. */
async function renameStory(page: Page, title: string) {
  await openAsOwner(page, '/tools');
  await page.locator('#sourceDocx').click();
  await page.locator('#docxFile').setInputFiles({ name: `${title}.docx`, mimeType: DOCX, buffer: buildDocx(CHAPTERS.map((text) => ({ text }))) });
  await page.locator('#btnParseDocx').click();
  await expect(page.locator('#panelVersion')).toBeVisible();
  await expect(page.locator('#tabPublish')).toHaveClass(/disabled/);
  await page.locator('#congOld').fill('Lăng Hàn Dạ');
  await page.locator('#thuOld').fill('Bạch Vân Phi');
  await page.locator('#btnApplyVersion').click();
  await expect(page.getByTestId('version-result')).toContainText('Đã đổi ver 2 chương');
}

async function rememberSlug(page: Page) {
  slug = (await page.getByTestId('tool-publish-read').getAttribute('href'))!.split('/').pop()!;
  return slug;
}

async function myStories(page: Page, title: string) {
  const mine = await (await page.request.get('/api/v1/stories/mine')).json();
  return mine.items.filter((item: { title: string; deletedAt: string | null }) => item.title.startsWith(title) && !item.deletedAt);
}

const review = (page: Page) => page.getByTestId('review-box');
const row = (page: Page, phrase: string) =>
  page.getByTestId('review-row').filter({ has: page.locator('strong', { hasText: new RegExp(`^${phrase}$`) }) });

test.describe('Đổi ver, kiểm duyệt rồi đăng truyện', () => {
  test.afterEach(async ({ page }) => {
    if (!slug) return;
    const { csrfToken } = await (await page.request.get('/api/v1/auth/csrf')).json();
    await page.request.delete(`/api/v1/stories/${slug}`, { headers: { 'X-CSRF-Token': csrfToken } });
    slug = '';
  });

  test('[TC-CHANGE-PUB-001] review finds a leftover name, fixing it reaches readers, publishing again updates the same story', async ({ page, browser, baseURL }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const title = `Truyện đổi ver ${Date.now()}`;
    await renameStory(page, title);
    expect(await myStories(page, title)).toHaveLength(0);

    await page.getByTestId('tool-review').click();
    await expect(page.getByTestId('review-summary')).toContainText('Còn 1 cách viết tên gốc chưa đổi');
    await expect(row(page, 'Phi')).toContainText('cậu khẽ gọi Phi ca một tiếng');
    await expect(row(page, 'Phi').getByRole('checkbox')).toBeChecked();
    await page.getByTestId('review-fix').click();
    await expect(review(page)).toContainText('Đã đổi thêm 1 chỗ');
    await expect(page.getByTestId('review-summary')).toContainText('Không còn tên gốc');

    await page.getByTestId('tool-go-publish').click();
    await expect(page.getByTestId('publish-review-state')).toHaveText('Đã kiểm duyệt tên còn sót.');
    await expect(page.getByTestId('tool-publish-title')).toHaveValue(title);
    const submit = page.getByTestId('tool-publish-submit');
    await submit.click();
    await expect(page.locator('#alertPublish')).toContainText('Chọn thể loại');
    await expect(page.getByTestId('tool-publish-genre')).toBeFocused();
    await page.getByTestId('tool-publish-genre').selectOption({ label: 'Cổ trang' });
    await submit.click();
    const result = page.getByTestId('tool-publish-result');
    await expect(result).toContainText(`Đã đăng “${title}”`, { timeout: 30000 });
    await expect(result).toContainText('2 chương đang công khai.');
    const first = await rememberSlug(page);

    const guest = await (await browser.newContext({ baseURL })).newPage();
    await guest.goto(`/truyen/${first}/chuong/2`);
    await expect(guest.locator('h1')).toHaveText('Chương 2: Chia xa');
    await expect(guest.getByTestId('reader-body')).toContainText('Vương Nhất Bác nhìn Tiêu Chiến thật lâu');
    await expect(guest.getByTestId('reader-body')).toContainText('cậu khẽ gọi Chiến ca một tiếng');

    // Sửa tên mà chưa đổi lại thì chưa cho đăng, tránh đăng bản cũ.
    await page.locator('#tabVersion').click();
    await page.locator('#keepNames').fill('Bạch Vân Phi');
    await expect(page.locator('#versionStale')).toBeVisible();
    await expect(page.getByTestId('tool-go-publish')).toBeDisabled();
    await expect(page.locator('#tabPublish')).toHaveClass(/disabled/);
    await page.locator('#btnApplyVersion').click();
    await expect(page.locator('#versionStale')).toBeHidden();
    await page.getByTestId('tool-go-publish').click();
    await expect(page.getByTestId('publish-review-state')).toHaveText('Chưa kiểm duyệt tên còn sót.');
    await page.getByTestId('tool-publish-title').fill(`${title} mới`);
    await expect(submit).toHaveText('Cập nhật truyện');
    await submit.click();
    await expect(result).toContainText(`Đã cập nhật “${title} mới”`, { timeout: 30000 });
    expect(await rememberSlug(page)).toBe(first);
    await guest.reload();
    // Cụm giữ nguyên trở lại như cũ, chỗ đã đổi tiếp ở lần kiểm duyệt trước vẫn còn.
    await expect(guest.getByTestId('reader-body')).toContainText('Vương Nhất Bác nhìn Bạch Vân Phi');
    await expect(guest.getByTestId('reader-body')).toContainText('cậu khẽ gọi Chiến ca một tiếng');
    expect(await myStories(page, title)).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test('[TC-CHANGE-REV-001] a typed name is replaced too, can be undone, and the HTML file has the fixes', async ({ page }) => {
    const title = `Truyện kiểm duyệt ${Date.now()}`;
    await renameStory(page, title);
    await page.getByTestId('tool-review').click();
    await row(page, 'Phi').getByLabel('Đổi thành').fill('Tiểu Tán');
    await page.getByTestId('review-fix').click();
    await expect(page.getByTestId('review-applied')).toContainText('Phi → Tiểu Tán × 1');

    const typed = async (find: string, replace: string) => {
      await page.getByText('Đổi thêm một tên khác').click();
      await page.getByTestId('review-find').fill(find);
      await page.getByTestId('review-replace').fill(replace);
      await page.getByTestId('review-typed-fix').click();
    };
    await typed('A Khờ', 'A Bác');
    await expect(review(page)).toContainText('Không thấy "A Khờ" trong truyện');
    await page.getByTestId('review-find').fill('A Ngốc');
    await page.getByTestId('review-typed-fix').click();
    await expect(page.getByTestId('review-applied')).toContainText('A Ngốc → A Bác × 1');
    await page.getByRole('button', { name: 'Bỏ đổi Phi' }).click();
    await expect(page.getByTestId('review-applied')).not.toContainText('Phi');
    await expect(page.getByTestId('review-summary')).toContainText('Còn 1 cách viết');

    await page.getByTestId('tool-go-publish').click();
    await expect(page.getByTestId('publish-review-state')).toHaveText('Còn 1 cách viết tên gốc chưa đổi.');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('tool-download-html').click()]);
    expect(download.suggestedFilename()).toBe(`${title}_BJYX.html`);
    const html = fs.readFileSync(await download.path(), 'utf8');
    expect(html).toContain('Vương Nhất Bác nhìn Tiêu Chiến');
    expect(html).toContain('A Bác chạy tới');
    expect(html).toContain('gọi Phi ca');
    expect(await myStories(page, title)).toHaveLength(0);

    await page.getByRole('button', { name: 'Xem lại' }).click();
    await expect(row(page, 'Phi')).toBeVisible();
  });

  test('[TC-CHANGE-PUB-003] a failed upload can be sent again without renaming again or doubling the story', async ({ page }) => {
    const title = `Truyện đăng lại ${Date.now()}`;
    await renameStory(page, title);
    await page.getByTestId('tool-go-publish').click();
    await page.getByTestId('tool-publish-genre').selectOption({ index: 1 });
    const keys: string[] = [];
    // Lần đầu: máy chủ đã đăng xong nhưng câu trả lời bị mất giữa đường.
    await page.route('**/api/v1/publishing/text', async (route) => {
      keys.push(route.request().headers()['idempotency-key']);
      if (keys.length > 1) return route.continue();
      await route.fetch();
      return route.abort();
    });
    const submit = page.getByTestId('tool-publish-submit');
    await submit.click();
    const result = page.getByTestId('tool-publish-result');
    await expect(result).toContainText('Chưa đăng được', { timeout: 30000 });
    await expect(submit).toHaveText('Đăng lại');
    await submit.click();
    await expect(result).toContainText(`Đã đăng “${title}”`, { timeout: 30000 });
    await rememberSlug(page);
    expect(keys[1]).toBe(keys[0]);
    expect(await myStories(page, title)).toHaveLength(1);
  });

  test('[TC-CHANGE-PUB-004] renaming, review and the HTML file still work when publishing is not connected', async ({ page }) => {
    await page.route('**/api/v1/genres', (route) => route.fulfill({ status: 502, json: { detail: 'API chưa chạy.' } }));
    await renameStory(page, 'Thử');
    await page.getByTestId('tool-review').click();
    await expect(row(page, 'Phi')).toBeVisible();
    await page.getByTestId('tool-go-publish').click();
    await expect(page.getByTestId('tool-publish-note')).toContainText('Chưa nối được với phần đăng truyện');
    await expect(page.getByTestId('tool-publish-submit')).toBeHidden();
    await Promise.all([page.waitForEvent('download'), page.getByTestId('tool-download-html').click()]);

    // Máy chủ chạy lại thì mở lại bước này là đăng được.
    await page.unroute('**/api/v1/genres');
    await page.locator('#tabVersion').click();
    await page.locator('#tabPublish').click();
    await expect(page.getByTestId('tool-publish-submit')).toBeVisible();
    await expect(page.getByTestId('tool-publish-note')).toBeHidden();
  });
});

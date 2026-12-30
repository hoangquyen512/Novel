import { test, expect, type Page } from '@playwright/test';
import { buildDocx } from '../apps/api/test/docx-fixture';
import { openAsOwner } from './admin-login';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const BODY = 'Đoạn văn này đủ dài hơn năm mươi ký tự để chương được phép đăng công khai trên trang.';

const wordFile = (lines: string[], name = 'Truyện thử.docx') => ({
  name,
  mimeType: DOCX,
  buffer: buildDocx(lines.map((text) => ({ text }))),
});

let slug = '';

/** Đăng một truyện thử công khai, trả về tên truyện. */
async function publishStory(page: Page, chapters: string[]) {
  const title = `Truyện thử ${Date.now()}`;
  await openAsOwner(page, '/truyen-moi');
  await expect(page.getByTestId('story-genre').locator('option')).not.toHaveCount(1);
  await page.getByTestId('publish-file').setInputFiles(wordFile([title, ...chapters.flatMap((line) => [line, BODY])]));
  await expect(page.getByTestId('split-status')).toContainText('Đã tách', { timeout: 30000 });
  await page.getByTestId('story-title').fill(title);
  await page.getByTestId('story-genre').selectOption({ index: 1 });
  await page.getByTestId('publish-submit').click();
  await expect(page.getByTestId('publish-done')).toBeVisible({ timeout: 30000 });
  slug = (await page.getByTestId('publish-read').getAttribute('href'))!.split('/').pop()!;
  return title;
}

async function importFile(page: Page, lines: string[]) {
  await page.goto(`/sang-tac/${slug}/nhap`);
  await expect(page.locator('#storyName')).toContainText('đang có');
  await page.getByTestId('import-file').setInputFiles(wordFile(lines.flatMap((line) => [line, BODY])));
  await expect(page.getByTestId('import-chapter').first()).toBeVisible({ timeout: 30000 });
}

test.describe('Trang của chủ', () => {
  test.afterEach(async ({ page }) => {
    if (!slug) return;
    const { csrfToken } = await (await page.request.get('/api/v1/auth/csrf')).json();
    await page.request.delete(`/api/v1/stories/${slug}`, { headers: { 'X-CSRF-Token': csrfToken } });
    slug = '';
  });

  test('[TC-STO-MINE-001] find, delete, undo and restore a story in the created list', async ({ page, request }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const title = await publishStory(page, ['Chương 1: Một']);
    const isPublic = async () => !(await (await request.get(`/truyen/${slug}`)).text()).includes('story-missing');
    const row = page.getByTestId('live-stories').getByTestId('my-story-row').filter({ hasText: title });

    await page.goto('/truyen-cua-toi');
    await expect(row).toContainText('Công khai');
    await expect(row).toContainText('1 chương');
    await page.getByTestId('story-find').fill(title.toLowerCase().replace('truyện thử', 'truyen thu'));
    await expect(page.getByTestId('live-stories').getByTestId('my-story-row')).toHaveCount(1);

    await row.getByTestId('story-delete').click();
    await page.getByTestId('confirm-dialog').getByRole('button', { name: 'Hủy' }).click();
    await expect(row).toBeVisible();

    await row.getByTestId('story-delete').click();
    await page.getByTestId('confirm-yes').click();
    await expect(page.getByTestId('my-stories-message')).toContainText(`Đã xóa “${title}”.`);
    await expect(row).toHaveCount(0);
    expect(await isPublic()).toBe(false);
    await page.getByTestId('story-undo').click();
    await expect(row).toContainText('Công khai');
    expect(await isPublic()).toBe(true);

    await row.getByTestId('story-delete').click();
    await page.getByTestId('confirm-yes').click();
    await expect(row).toHaveCount(0);
    await page.reload();
    const deleted = page.getByTestId('deleted-stories');
    await deleted.locator('summary').click();
    await deleted.getByTestId('my-story-row').filter({ hasText: title }).getByTestId('story-restore').click();
    await expect(row).toContainText('Riêng tư');
    expect(errors).toEqual([]);
  });

  test('[TC-PUB-IMPORT-001] a chapter number the story already has must be skipped or replaced', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await publishStory(page, ['Chương 1: Một', 'Chương 2: Hai']);

    await importFile(page, ['Chương 2: Hai mới', 'Chương 3: Ba']);
    await expect(page.getByTestId('clash-bar')).toContainText('1 chương');
    await page.getByTestId('import-confirm').click();
    await expect(page.getByTestId('import-error')).toContainText('chưa chọn cách xử lý');
    await page.getByTestId('skip-all-existing').click();
    await page.getByTestId('import-confirm').click();
    await expect(page.getByTestId('import-done')).toContainText('Đã thêm 1 chương mới', { timeout: 30000 });
    await page.goto(`/sang-tac/${slug}`);
    await expect(page.getByTestId('studio-chapter-list').locator('li')).toHaveText([/Chương 1\s*Một/, /Chương 2\s*Hai\s/, /Chương 3\s*Ba/]);

    await importFile(page, ['Chương 2: Hai mới', 'Chương 4: Bốn']);
    await page.getByTestId('overwrite-chapter-2').click();
    // Sửa tên không được làm mất chỗ đang gõ.
    const name = page.getByTestId('import-chapter').nth(1).locator('input[type="text"]').last();
    await name.fill('');
    await name.pressSequentially('Bốn sửa');
    await expect(name).toBeFocused();
    await page.getByTestId('import-confirm').click();
    await expect(page.getByTestId('import-done')).toContainText('Đã thêm 1 chương mới, thay 1 chương cũ', { timeout: 30000 });
    await page.goto(`/sang-tac/${slug}`);
    await expect(page.getByTestId('studio-chapter-list')).toContainText('Hai mới');
    await expect(page.getByTestId('studio-chapter-list')).toContainText('Bốn sửa');
    expect(errors).toEqual([]);
  });

  test('[TC-ADM-TABS-001] opening a second tab does not break the first one', async ({ page, context }) => {
    await openAsOwner(page, '/truyen-moi');
    await expect(page.getByTestId('story-genre').locator('option')).not.toHaveCount(1);
    const other = await context.newPage();
    await other.goto('/truyen-cua-toi');
    await expect(other.getByTestId('my-story-row').first()).toBeAttached();

    await page.getByTestId('publish-file').setInputFiles(wordFile(['Chương 1: Một', BODY]));
    await expect(page.getByTestId('split-status')).toContainText('Đã tách 1 chương', { timeout: 30000 });
  });

  test('[TC-STO-STUDIO-001] deleting from the studio asks first and closes the reading page', async ({ page, request }) => {
    await publishStory(page, ['Chương 1: Một']);
    await page.goto(`/sang-tac/${slug}`);
    await expect(page.getByTestId('studio-publish')).toBeHidden();
    await page.getByTestId('story-delete').click();
    await expect(page.getByTestId('confirm-dialog')).toContainText('30 ngày');
    await page.getByTestId('confirm-yes').click();
    await page.waitForURL('**/truyen-cua-toi');
    expect(await (await request.get(`/truyen/${slug}`)).text()).toContain('story-missing');
  });
});

import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const SHOT = path.join(__dirname, '..', 'qa', 'runs', 'screenshots');
fs.mkdirSync(SHOT, { recursive: true });

async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(SHOT, `${name}.png`), fullPage: true });
}

function watchApi(page: Page, allow: { status: number; urlPart: string }[] = []) {
  const problems: string[] = [];
  page.on('response', (res) => {
    const url = res.url();
    if (!url.includes('/api/v1/')) return;
    const status = res.status();
    if (status < 400 || status === 401 || status === 403 || status === 404 || status === 409 || status === 413 || status === 415) {
      return;
    }
    if (allow.some((rule) => status === rule.status && url.includes(rule.urlPart))) return;
    problems.push(`${status} ${url}`);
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

async function apiLogin(request: APIRequestContext, email: string) {
  const res = await request.post('http://localhost:4000/api/v1/auth/login', {
    data: { email, password: 'Password1' },
  });
  expect([200, 201]).toContain(res.status());
  const body = await res.json();
  return body.csrfToken as string;
}

test.describe('STO adversarial roles', () => {
  test('[TC-STO-UI-001] guest home loads public stories from DB', async ({ page }) => {
    const problems = watchApi(page);
    await page.goto('/');
    await expect(page.getByTestId('brand').or(page.getByRole('link', { name: /QinComic/i })).first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Nhật ký riêng');
    await shot(page, 'sto-01-home-public');
    await page.goto('/stories');
    await expect(page.getByText('Gió mát biển')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Đêm cuối cùng')).toBeVisible();
    await expect(page.getByText('Mùa hè ngưng')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Nhật ký riêng');
    await expect(page.locator('body')).not.toContainText('Đường chỉ link');
    await shot(page, 'sto-01b-explore-public');
    expect(problems).toEqual([]);
  });

  test('[TC-STO-UI-002] guest explore, private hidden, unlisted by link', async ({ page }) => {
    const problems = watchApi(page);
    await page.goto('/stories');
    await expect(page.getByTestId('explore-page')).toBeVisible();
    await expect(page.getByText('Gió mát biển')).toBeVisible({ timeout: 15000 });
    await page.getByTestId('explore-status').selectOption('hiatus');
    await expect(page.getByText('Mùa hè ngưng')).toBeVisible();
    await expect(page.getByText('Gió mát biển')).toHaveCount(0);
    await shot(page, 'sto-02-explore-hiatus');

    await page.goto('/stories/nhat-ky-rieng');
    await expect(page.getByTestId('story-detail-error')).toContainText(/Không tìm thấy/i);
    await shot(page, 'sto-03-private-hidden');

    await page.goto('/stories/duong-chi-link');
    await expect(page.getByTestId('story-header-title')).toHaveText('Đường chỉ link');
    await shot(page, 'sto-04-unlisted-link');

    await page.goto('/stories/mua-he-ngung');
    await expect(page.getByTestId('hiatus-warning')).toBeVisible();
    await shot(page, 'sto-05-hiatus-detail');

    await page.goto('/stories/da-xoa-mem');
    await expect(page.getByTestId('story-detail-error')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('[TC-STO-UI-003] author manages own stories; other author cannot edit', async ({ page }) => {
    const problems = watchApi(page, [{ status: 400, urlPart: '/stories/ban-nhap-moi' }]);
    await login(page, 'author@qincomic.local');
    await page.goto('/stories/mine');
    await expect(page.getByTestId('my-stories-page')).toBeVisible();
    await expect(page.getByText('Nhật ký riêng')).toBeVisible();
    await expect(page.getByText('Bản nháp mới')).toBeVisible();
    await shot(page, 'sto-08-author-mine');

    await page.goto('/stories/ban-nhap-moi/edit');
    await page.getByTestId('tab-visibility').click();
    await page.getByTestId('edit-status').selectOption('ongoing');
    await page.getByTestId('edit-visibility').selectOption('public');
    await page.getByTestId('story-save').click();
    await expect(page.getByTestId('story-edit-error')).toContainText(/chương đã đăng|ảnh bìa/i);
    await shot(page, 'sto-09-cannot-publish-draft');

    await page.goto('/stories/gio-mat-bien/edit');
    const title = page.getByTestId('edit-title');
    await expect(title).toHaveValue('Gió mát biển');
    await title.fill('Gió mát biển sửa');
    await page.getByTestId('story-save').click();
    await expect(page.getByTestId('story-edit-ok')).toBeVisible();
    await expect(page.getByText(/Slug hiện tại: gio-mat-bien/)).toBeVisible();
    await title.fill('Gió mát biển');
    await page.getByTestId('story-save').click();
    await expect(page.getByTestId('story-edit-ok')).toBeVisible();
    await shot(page, 'sto-10-author-edit');

    await page.goto('/login');
    await page.getByTestId('login-email').fill('author2@qincomic.local');
    await page.getByTestId('login-password').fill('Password1');
    await page.getByTestId('login-submit').click();
    await expect(page.getByTestId('home')).toBeVisible({ timeout: 15000 });
    await page.goto('/stories/gio-mat-bien/edit');
    await expect(page.getByTestId('story-edit-forbidden')).toBeVisible();
    await expect(page.getByTestId('story-save')).toHaveCount(0);
    await shot(page, 'sto-11-other-author-forbidden');
    expect(problems).toEqual([]);
  });

  test('[TC-STO-UI-004] create, soft-delete, restore from real form', async ({ page }) => {
    const problems = watchApi(page);
    const title = `Truyện kiểm thử ${Date.now().toString().slice(-6)}`;
    await login(page, 'author@qincomic.local');
    await page.goto('/stories/new');
    await expect(page.getByTestId('story-create-page')).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'sto-12-create-mobile');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByTestId('story-title').fill(title);
    await page.getByTestId('story-summary').fill('Tóm tắt do form tạo, lưu vào CSDL.');
    await page.getByTestId('story-tags').fill('tu tiên');
    await page.getByTestId('story-create-submit').click();
    await expect(page.getByTestId('story-edit-page')).toBeVisible({ timeout: 15000 });
    const slug = new URL(page.url()).pathname.split('/')[2];
    await expect(page.getByTestId('edit-title')).toHaveValue(title);
    await shot(page, 'sto-13-created');

    await page.getByTestId('story-delete').click();
    await expect(page.getByTestId('confirm-dialog')).toBeVisible();
    await shot(page, 'sto-14-confirm-delete');
    await page.getByTestId('story-delete-confirm').click();
    await expect(page.getByTestId('my-stories-page')).toBeVisible();
    await expect(page.getByText(title)).toBeVisible();

    await page.getByTestId(`edit-${slug}`).click();
    await expect(page.getByTestId('story-restore')).toBeVisible({ timeout: 15000 });
    await page.getByTestId('story-restore').click();
    await expect(page.getByTestId('story-edit-ok')).toContainText(/khôi phục/i);
    await shot(page, 'sto-15-restored');
    expect(problems).toEqual([]);
  });

  test('[TC-STO-API-001] concurrent patch returns 409 with current body', async ({ request }) => {
    const csrf = await apiLogin(request, 'author@qincomic.local');
    const currentRes = await request.get('http://localhost:4000/api/v1/stories/gio-mat-bien');
    expect(currentRes.status()).toBe(200);
    const current = await currentRes.json();
    const headers = { 'X-CSRF-Token': csrf, 'If-Match': String(current.version), 'Content-Type': 'application/json' };
    const first = request.patch('http://localhost:4000/api/v1/stories/gio-mat-bien', {
      headers,
      data: { summary: current.summary, version: current.version },
    });
    const second = request.patch('http://localhost:4000/api/v1/stories/gio-mat-bien', {
      headers,
      data: { summary: current.summary, version: current.version },
    });
    const [a, b] = await Promise.all([first, second]);
    const statuses = [a.status(), b.status()].sort();
    expect(statuses).toEqual([200, 409]);
    const conflict = a.status() === 409 ? a : b;
    const body = await conflict.json();
    expect(body.code).toBe('CONFLICT_VERSION');
    expect(body.current?.slug).toBe('gio-mat-bien');
  });

  test('[TC-STO-API-002] reader cannot create a story', async ({ request }) => {
    const email = `sto.reader.${Date.now()}@qincomic.local`;
    const registered = await request.post('http://localhost:4000/api/v1/auth/register', {
      data: {
        email,
        password: 'Password1',
        displayName: `StoR${Date.now().toString().slice(-6)}`,
        consents: { termsVersion: '2026-09-24', privacyVersion: '2026-09-24' },
      },
    });
    expect([200, 201]).toContain(registered.status());
    const csrf = (await registered.json()).csrfToken as string;
    const genres = await request.get('http://localhost:4000/api/v1/genres');
    const genreId = (await genres.json()).items[0].id;
    const res = await request.post('http://localhost:4000/api/v1/stories', {
      headers: { 'X-CSRF-Token': csrf },
      data: { title: 'Khong duoc tao', primaryGenreId: genreId },
    });
    expect(res.status()).toBe(403);
    expect((await res.json()).code).toBe('FORBIDDEN');
  });
});

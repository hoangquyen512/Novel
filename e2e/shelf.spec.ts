import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const SHOT = path.join(__dirname, '..', 'qa', 'runs', 'screenshots');
fs.mkdirSync(SHOT, { recursive: true });

function watchHttp(page) {
  const bad = [];
  page.on('response', (res) => {
    const status = res.status();
    if (status === 400 || status >= 500) bad.push(`${status} ${res.url()}`);
  });
  return bad;
}

test.describe('Home shelf on Express', () => {
  test('[TC-DIS-HOME-SHELF-001] guest shelf is in the HTML and is not a poster', async ({ page, request }) => {
    const bad = watchHttp(page);
    const html = await (await request.get('/')).text();
    expect(html).toContain('Gió mát biển');
    expect(html).not.toContain('hero-bg');
    await page.goto('/');
    await expect(page.getByTestId('home-new').getByTestId('story-card-title').first()).toHaveText('Bóng tối sâu');
    await expect(page.getByTestId('home-continue')).toHaveCount(0);
    await expect(page.getByTestId('bottom-nav')).toBeHidden();
    await expect(page.getByTestId('nav-admin')).toHaveCount(0);
    await expect(page.getByTestId('nav-feedback')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT, '20-shelf-desktop.png') });
    expect(bad).toEqual([]);
  });

  test('[TC-DIS-HOME-SHELF-002] phone dock and continue reading remembered on the device', async ({ page, baseURL }) => {
    const bad = watchHttp(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('dock-search')).toBeVisible();
    await page.goto('/truyen/gio-mat-bien/chuong/2');
    await expect(page.getByTestId('reader-body')).not.toBeEmpty();
    await page.evaluate(() => QinAuth.saveReading('truyen-khong-con', 3));
    await page.goto('/');
    await expect(page.getByTestId('home-continue-gio-mat-bien')).toContainText('Đang đọc chương 2');
    await expect(page.getByTestId('home-continue').locator('a')).toHaveCount(1);
    await page.goto('/truyen/gio-mat-bien/chuong/2');
    await expect(page.getByTestId('reader-body')).not.toBeEmpty();
    await page.goto('/');
    await page.getByTestId('home-search').fill('');
    await page.getByTestId('home-search-form').evaluate((form) => form.requestSubmit());
    await expect(page).toHaveURL(new URL('/', baseURL).href);
    await expect(page.getByTestId('home-continue')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT, '21-shelf-mobile.png'), fullPage: true });
    await page.getByTestId('dock-continue').click();
    await expect(page).toHaveURL(/\/truyen\/gio-mat-bien\/chuong\/2$/);
    expect(bad).toEqual([]);
  });

  test('[TC-DIS-HOME-SHELF-003] search uses real rows', async ({ page }) => {
    const bad = watchHttp(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('dock-feedback')).toBeVisible();
    await page.getByTestId('home-search').fill('Gió');
    await page.getByTestId('home-search-form').evaluate((form) => form.requestSubmit());
    await expect(page.getByTestId('search-grid').getByTestId('story-card-title').first()).toContainText('Gió');
    expect(bad).toEqual([]);
    await page.screenshot({ path: path.join(SHOT, '22-shelf-search.png'), fullPage: true });
  });

  test('[TC-DIS-GENRE-001] two genres only, and every public story opens without asking for age', async ({ page, request }) => {
    const genres = (await (await request.get('/api/v1/genres')).json()).items.map((genre) => genre.name);
    expect(genres).toEqual(['Cổ trang', 'Hiện đại']);
    await page.goto('/');
    await expect(page.getByTestId('home-genres').locator('a')).toHaveText(['Cổ trang', 'Hiện đại']);
    await page.getByTestId('home-genre-hien-dai').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thể loại Hiện đại');
    await expect(page.getByTestId('genre-grid')).toContainText('Gió mát biển');
    await page.goto('/the-loai/co-trang');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thể loại Cổ trang');
    await expect(page.locator('body')).not.toContainText('Gió mát biển');
    await page.goto('/truyen/bong-toi-sau');
    await expect(page.getByTestId('story-page')).toContainText('Hiện đại');
    await page.goto('/truyen/bong-toi-sau/chuong/1');
    await expect(page.getByTestId('reader-body')).not.toBeEmpty();
    await expect(page.locator('body')).not.toContainText(/18\+|tuổi/);
  });
});

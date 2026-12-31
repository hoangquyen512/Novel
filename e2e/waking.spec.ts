import { expect, test, type Page } from '@playwright/test';
import { renderWakingPage } from '../home-render';

/** Máy chủ truyện đang ngủ trong `times` lần hỏi đầu: trang web trả trang chờ như server.js. */
async function sleepFor(page: Page, path: string, times: number) {
  let asked = 0;
  await page.route((url) => url.pathname === path, (route) => {
    asked += 1;
    return asked <= times ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: renderWakingPage() }) : route.continue();
  });
  return () => asked;
}

test.describe('Máy chủ truyện đang thức dậy', () => {
  test('[TC-DIS-WAKE-001] the shelf opens by itself once the server is awake, without looping', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    const asked = await sleepFor(page, '/', 2);
    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('Đang mở kệ truyện');
    await expect(page.locator('body')).not.toContainText('Chưa tải được');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await expect(page.getByTestId('home-new')).toBeVisible({ timeout: 15000 });
    const total = asked();
    await page.waitForTimeout(3500);
    expect(asked()).toBe(total);
  });

  test('[TC-DIS-WAKE-002] a story page and a search keep their own address while waiting', async ({ page }) => {
    await sleepFor(page, '/truyen/gio-mat-bien', 1);
    await page.goto('/truyen/gio-mat-bien');
    await expect(page.getByTestId('shelf-waking')).toBeVisible();
    await expect(page.getByTestId('story-page')).toContainText('Gió mát biển', { timeout: 15000 });

    await sleepFor(page, '/tim-kiem', 1);
    await page.goto('/tim-kiem?q=bien');
    await expect(page.getByTestId('shelf-waking')).toBeVisible();
    await expect(page.locator('h1')).toHaveText('Kết quả “bien”', { timeout: 15000 });
  });

  test('[TC-RD-WAKE-001] a chapter waits for the server, and only a missing chapter is an error', async ({ page }) => {
    let asked = 0;
    await page.route('**/api/v1/stories/*/chapters/*', (route) => {
      asked += 1;
      return asked <= 2 ? route.fulfill({ status: 502, contentType: 'text/html', body: 'Bad Gateway' }) : route.continue();
    });
    await page.goto('/truyen/gio-mat-bien/chuong/1');
    await expect(page.locator('h1')).toHaveText('Đang mở chương…');
    await expect(page.getByTestId('reader-waking')).toContainText('Chương sẽ tự hiện khi xong');
    await expect(page.getByTestId('reader-body').locator('p').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('h1')).toContainText('Chương 1');
    await expect(page.getByTestId('reader-waking')).toBeHidden();
    await expect(page.locator('#error')).toBeHidden();
  });
});

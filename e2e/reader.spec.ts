import { test, expect } from '@playwright/test';

test.describe('Trang đọc chương', () => {
  test('[TC-RD-SETTINGS-001] text size and background stay after reload and keep the reading place', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/truyen/gio-mat-bien/chuong/1');
    const body = page.getByTestId('reader-body');
    await expect(body.locator('p').first()).toBeVisible();
    await expect(body).toHaveCSS('font-size', '18px');

    // Chương mẫu ngắn, nhân đoạn lên để có chỗ kéo.
    await body.evaluate((element) => {
      const paragraph = element.querySelector('p')!;
      for (let index = 0; index < 80; index += 1) element.append(paragraph.cloneNode(true));
      element.children[40].scrollIntoView();
    });
    await page.evaluate(() => window.scrollBy(0, -200));
    await page.getByTestId('reader-settings').click();
    const place = () =>
      page.evaluate(() => {
        const top = document.getElementById('bar')!.getBoundingClientRect().bottom;
        return [...document.getElementById('body')!.children].findIndex((element) => element.getBoundingClientRect().bottom > top);
      });
    const before = await place();
    expect(before).toBeGreaterThan(10);
    await page.getByTestId('reader-bigger').click();
    await page.getByTestId('reader-bigger').click();
    await expect(body).toHaveCSS('font-size', '22px');
    expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1);
    await page.getByTestId('reader-dark').click();

    await page.reload();
    await expect(body).toHaveCSS('font-size', '22px');
    await expect(page.locator('body')).toHaveAttribute('data-reader-theme', 'dark');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });

  test('[TC-RD-SETTINGS-002] a missing chapter says so and leads back to the story', async ({ page }) => {
    await page.goto('/truyen/gio-mat-bien/chuong/999');
    await expect(page.locator('h1')).toHaveText('Không mở được chương');
    await expect(page.getByTestId('reader-next')).toBeHidden();
    await page.getByTestId('reader-list').click();
    await page.waitForURL('**/truyen/gio-mat-bien');
  });
});

import { type Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

/** Tài khoản /admin: lấy từ biến môi trường khi chạy với máy chủ thử, nếu không thì từ .env ở gốc repo. */
export function adminCreds() {
  const file = path.join(__dirname, '..', '.env');
  const env = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const read = (name: string) => process.env[name] ?? new RegExp(`^${name}=(.*)$`, 'm').exec(env)?.[1]?.trim();
  return { user: read('ADMIN_USER') || 'admin', pass: read('ADMIN_PASS') || '' };
}

export async function fillAdminLogin(page: Page) {
  const { user, pass } = adminCreds();
  await page.locator('#username').fill(user);
  await page.locator('#password').fill(pass);
  await page.locator('#btnLogin').click();
}

/** Mở một trang của chủ trang: bị hỏi đăng nhập ở /admin rồi được đưa trở lại. */
export async function openAsOwner(page: Page, target: string) {
  await page.goto(target);
  await fillAdminLogin(page);
  await page.waitForURL((url) => url.pathname === target);
}

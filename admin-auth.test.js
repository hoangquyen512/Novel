const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAdminAuth } = require('./admin-auth');

const make = (extra) => createAdminAuth({ user: 'admin', pass: 'mat-khau-thu', secret: 'bi-mat-thu', ...extra });
const cookieOf = (setCookie) => setCookie.split(';')[0];

test('[TC-ADM-AUTH-001] đúng tài khoản thì có phiên, sai thì không', () => {
  const auth = make();
  assert.equal(auth.check('admin', 'mat-khau-thu', '1.1.1.1'), 'ok');
  assert.equal(auth.check('admin', 'sai', '1.1.1.1'), 'wrong');
  assert.equal(auth.check('khac', 'mat-khau-thu', '1.1.1.1'), 'wrong');
  assert.equal(auth.verify(`a=1; ${cookieOf(auth.sessionCookie())}`), 'admin');
  assert.equal(auth.verify(''), null);
  assert.equal(auth.verify('dac_admin=%E0%A4%A'), null);
});

test('[TC-ADM-AUTH-002] cookie bị sửa, hết hạn hoặc ký bằng khóa khác đều bị từ chối', () => {
  const auth = make();
  const now = Date.now();
  const cookie = cookieOf(auth.sessionCookie(now));
  assert.equal(auth.verify(cookie, now + 8 * 24 * 3600 * 1000), null);
  assert.equal(auth.verify(`${cookie}x`), null);
  const forged = Buffer.from(JSON.stringify({ u: 'admin', exp: now * 2 })).toString('base64url');
  assert.equal(auth.verify(`dac_admin=${forged}.${cookie.split('.')[1]}`), null);
  assert.equal(make({ secret: 'khac' }).verify(cookie), null);
});

test('[TC-ADM-AUTH-003] đổi mật khẩu thì phiên cũ hết hiệu lực', () => {
  const cookie = cookieOf(make().sessionCookie());
  assert.equal(make().verify(cookie), 'admin');
  assert.equal(make({ pass: 'mat-khau-moi' }).verify(cookie), null);
});

test('[TC-ADM-AUTH-004] dò sai 10 lần thì bị chặn 15 phút, theo từng địa chỉ', () => {
  const auth = make();
  const now = Date.now();
  for (let i = 0; i < 10; i += 1) assert.equal(auth.check('admin', 'sai', 'ke-do', now), 'wrong');
  assert.equal(auth.check('admin', 'mat-khau-thu', 'ke-do', now), 'limited');
  assert.equal(auth.check('admin', 'mat-khau-thu', 'chu-trang', now), 'ok');
  assert.equal(auth.check('admin', 'mat-khau-thu', 'ke-do', now + 16 * 60 * 1000), 'ok');
});

test('[TC-ADM-AUTH-005] chưa cấu hình mật khẩu thì không ai vào được', () => {
  const auth = make({ pass: '' });
  assert.equal(auth.configured, false);
  assert.equal(auth.check('admin', '', '1.1.1.1'), 'wrong');
  assert.equal(auth.verify(cookieOf(auth.sessionCookie())), null);
});

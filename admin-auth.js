/** Đăng nhập trang quản trị: một tài khoản chủ trang, cookie ký HMAC, chặn dò mật khẩu. */
const crypto = require('crypto');

const COOKIE = 'dac_admin';
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const FAIL_MAX = 10;

function sameText(a, b) {
  const left = crypto.createHash('sha256').update(String(a)).digest();
  const right = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(left, right);
}

function readCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) {
      try {
        return decodeURIComponent(part.slice(at + 1).trim());
      } catch (_) {
        return '';
      }
    }
  }
  return '';
}

function createAdminAuth({ user, pass, secret, secure = false }) {
  const configured = Boolean(pass);
  // Khóa ký gắn với mật khẩu: đổi ADMIN_PASS là mọi phiên cũ hết hiệu lực.
  const key = crypto
    .createHmac('sha256', secret || crypto.randomBytes(32))
    .update(JSON.stringify([user, pass]))
    .digest();
  const failures = new Map();

  const sign = (body) => crypto.createHmac('sha256', key).update(body).digest('base64url');
  const attributes = (maxAge) => `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;

  function recentFailures(ip, now) {
    const hits = (failures.get(ip) || []).filter((at) => now - at < FAIL_WINDOW_MS);
    if (hits.length) failures.set(ip, hits);
    else failures.delete(ip);
    return hits;
  }

  /** @returns {'ok' | 'wrong' | 'limited'} */
  function check(username, password, ip, now = Date.now()) {
    const hits = recentFailures(ip, now);
    if (hits.length >= FAIL_MAX) return 'limited';
    const userOk = sameText(username, user);
    const passOk = sameText(password, pass);
    if (configured && userOk && passOk) {
      failures.delete(ip);
      return 'ok';
    }
    failures.set(ip, [...hits, now]);
    return 'wrong';
  }

  function sessionCookie(now = Date.now()) {
    const body = Buffer.from(JSON.stringify({ u: user, exp: now + SESSION_MS })).toString('base64url');
    return `${COOKIE}=${body}.${sign(body)}; ${attributes(SESSION_MS / 1000)}`;
  }

  /** Tên tài khoản nếu cookie còn hiệu lực, ngược lại null. */
  function verify(cookieHeader, now = Date.now()) {
    if (!configured) return null;
    const [body, signature] = readCookie(cookieHeader, COOKIE).split('.');
    if (!body || !signature || !sameText(signature, sign(body))) return null;
    try {
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      return payload.exp > now && payload.u === user ? payload.u : null;
    } catch (_) {
      return null;
    }
  }

  return { configured, user, check, sessionCookie, verify, clearCookie: () => `${COOKIE}=; ${attributes(0)}` };
}

module.exports = { createAdminAuth };

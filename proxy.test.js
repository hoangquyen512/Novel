const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));

async function freePort() {
  const probe = http.createServer();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

test('API trả lời chậm hơn 4 giây vẫn tới trình duyệt, kể cả sau khi vừa mở trang chủ', async (t) => {
  const api = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    setTimeout(() => res.end('{"ok":true}'), req.url === '/api/v1/slow' ? 5000 : 0);
  });
  const apiPort = await listen(api);
  const port = await freePort();
  const web = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', IDENTITY_API_ORIGIN: `http://127.0.0.1:${apiPort}` },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  t.after(() => {
    web.kill();
    api.closeAllConnections();
    api.close();
  });
  await new Promise((resolve, reject) => {
    web.stdout.once('data', resolve);
    web.once('exit', () => reject(new Error('server.js không khởi động')));
  });

  await fetch(`http://127.0.0.1:${port}/`);
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/slow`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
});

const PAGES = ['/', '/tim-kiem', '/tim-kiem?q=an', '/kham-pha/moi', '/the-loai/co-trang', '/truyen/mot-truyen'];

async function startWeb(t, apiOrigin, env = {}) {
  const port = await freePort();
  const web = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', IDENTITY_API_ORIGIN: apiOrigin, ...env },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  t.after(() => web.kill());
  await new Promise((resolve, reject) => {
    web.stdout.once('data', resolve);
    web.once('exit', () => reject(new Error('server.js không khởi động')));
  });
  return `http://127.0.0.1:${port}`;
}

test('API không nối được thì hiện trang chờ, không báo là hết truyện', async (t) => {
  const origin = await startWeb(t, 'http://127.0.0.1:9');
  for (const page of PAGES) {
    const response = await fetch(origin + page);
    assert.equal(response.status, 200, page);
    assert.match(await response.text(), /data-waking/, page);
  }
});

test('API đang ngủ trả 502 ngay thì vẫn là trang chờ; thức dậy thì có nội dung; 404 mới là không tìm thấy', async (t) => {
  let status = 502;
  const api = http.createServer((_req, res) => {
    res.writeHead(status, { 'content-type': status === 200 ? 'application/json' : 'text/html' });
    res.end(status === 200 ? '{"items":[],"newStories":[]}' : 'Bad Gateway');
  });
  const apiPort = await listen(api);
  t.after(() => {
    api.closeAllConnections();
    api.close();
  });
  const origin = await startWeb(t, `http://127.0.0.1:${apiPort}`);
  const read = async (page) => (await fetch(origin + page)).text();

  for (status of [502, 503, 429]) {
    for (const page of PAGES) {
      const html = await read(page);
      assert.match(html, /data-waking/, `${status} ${page}`);
      assert.doesNotMatch(html, /Không tìm thấy|Kệ còn trống/, `${status} ${page}`);
    }
  }
  status = 200;
  for (const page of PAGES) assert.doesNotMatch(await read(page), /data-waking/, page);
  status = 404;
  assert.match(await read('/truyen/mot-truyen'), /Không tìm thấy truyện này/);
});

test('Trên Vercel không cần cài đặt gì: tự thành bản chỉ để đọc; chỗ khác thì không', async (t) => {
  const admin = (origin) => fetch(`${origin}/admin`, { redirect: 'manual' });
  const onVercel = await admin(await startWeb(t, 'http://127.0.0.1:9', { VERCEL: '1', ADMIN_ORIGIN: '' }));
  assert.equal(onVercel.status, 302);
  assert.equal(onVercel.headers.get('location'), 'https://qincomic.onrender.com/admin');
  const elsewhere = await admin(await startWeb(t, 'http://127.0.0.1:9', { VERCEL: '', ADMIN_ORIGIN: '' }));
  assert.equal(elsewhere.status, 200);
});

test('Bản chỉ để đọc (Vercel): đọc được truyện, phần của chủ trang chuyển sang trang quản trị', async (t) => {
  const posts = [];
  const api = http.createServer((req, res) => {
    if (req.method === 'POST') posts.push([req.url, req.headers['x-forwarded-for'], req.headers['x-internal-admin']]);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{"items":[],"newStories":[{"slug":"thu","title":"Truyện thử"}]}');
  });
  const apiPort = await listen(api);
  const ownerOrigin = 'https://quan-tri.example';
  t.after(() => {
    api.closeAllConnections();
    api.close();
  });
  // Có ADMIN_PASS cũng không mở phần quản trị ở bản này.
  const origin = await startWeb(t, `http://127.0.0.1:${apiPort}`, { ADMIN_ORIGIN: `${ownerOrigin}/`, ADMIN_PASS: 'thu' });

  assert.match(await (await fetch(`${origin}/`)).text(), /Truyện thử/);
  assert.equal((await fetch(`${origin}/api/health`)).status, 200);
  assert.equal((await fetch(`${origin}/api/v1/genres`)).status, 200);
  for (const page of ['/admin?next=%2Ftools', '/tools', '/login', '/truyen-cua-toi', '/truyen-moi', '/sang-tac/thu', '/sang-tac/thu/nhap?job=1']) {
    const response = await fetch(origin + page, { redirect: 'manual' });
    assert.equal(response.status, 302, page);
    assert.equal(response.headers.get('location'), ownerOrigin + page, page);
  }
  assert.equal((await fetch(`${origin}/api/story-info?url=x`)).status, 404);
  assert.equal((await fetch(`${origin}/api/admin/login`, { method: 'POST' })).status, 404);

  // Góp ý đi thẳng vào API, kèm địa chỉ người gửi; không ai giả làm trang quản trị được.
  await fetch(`${origin}/api/v1/feedback`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7', 'x-internal-admin': 'doan-mo' },
    body: '{}',
  });
  assert.deepEqual(posts, [['/api/v1/feedback', '203.0.113.7', undefined]]);
});

test('Trang quản trị đọc góp ý từ API, chờ khi API đang ngủ, và chỉ mở cho chủ trang', async (t) => {
  const seen = [];
  let calls = 0;
  const api = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      if (!req.url.startsWith('/api/v1/internal/admin/feedback')) return res.writeHead(200, { 'content-type': 'application/json' }).end('{}');
      calls += 1;
      if (calls === 1) return res.writeHead(502, { 'content-type': 'text/html' }).end('Bad Gateway');
      seen.push([req.method, req.url, req.headers['x-internal-admin'], body]);
      if (req.url.endsWith('/khong-co')) return res.writeHead(404, { 'content-type': 'application/json' }).end('{"detail":"Không tìm thấy góp ý này."}');
      return res.writeHead(200, { 'content-type': 'application/json' }).end('{"items":[{"id":"a"}]}');
    });
  });
  const apiPort = await listen(api);
  t.after(() => {
    api.closeAllConnections();
    api.close();
  });
  const origin = await startWeb(t, `http://127.0.0.1:${apiPort}`, { VERCEL: '', ADMIN_ORIGIN: '', ADMIN_USER: 'admin', ADMIN_PASS: 'thu', INTERNAL_ADMIN_SECRET: 'bi-mat-thu' });
  assert.equal((await fetch(`${origin}/api/admin/feedback`)).status, 401);
  assert.equal(calls, 0);
  const login = await fetch(`${origin}/api/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'thu' }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.getSetCookie().map((line) => line.split(';')[0]).join('; ');
  const call = (path, options = {}) =>
    fetch(`${origin}/api/admin/feedback${path}`, { ...options, headers: { cookie, 'content-type': 'application/json' } });
  assert.deepEqual(await (await call('?status=open&q=%C4%91%E1%BB%8Dc')).json(), { ok: true, items: [{ id: 'a' }] });
  assert.equal((await call('/abc', { method: 'PATCH', body: '{"status":"done"}' })).status, 200);
  const missing = await call('/khong-co', { method: 'PATCH', body: '{"status":"done"}' });
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error, 'Không tìm thấy góp ý này.');
  assert.deepEqual(seen.slice(0, 2), [
    ['GET', '/api/v1/internal/admin/feedback?status=open&q=%C4%91%E1%BB%8Dc', 'bi-mat-thu', ''],
    ['PATCH', '/api/v1/internal/admin/feedback/abc', 'bi-mat-thu', '{"status":"done"}'],
  ]);
});

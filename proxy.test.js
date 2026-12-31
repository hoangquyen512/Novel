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
  const api = http.createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{"items":[],"newStories":[{"slug":"thu","title":"Truyện thử"}]}');
  });
  // Trang quản trị trên Render đang ngủ trong hai lần gọi đầu.
  const received = [];
  let calls = 0;
  const owner = http.createServer((req, res) => {
    calls += 1;
    if (calls <= 2) {
      res.writeHead(502, { 'content-type': 'text/html' });
      return res.end('Bad Gateway');
    }
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    return req.on('end', () => {
      received.push({ url: req.url, ip: req.headers['x-forwarded-for'], body: JSON.parse(body) });
      const ok = Boolean(JSON.parse(body).message);
      res.writeHead(ok ? 200 : 400, { 'content-type': 'application/json' });
      res.end(ok ? '{"ok":true,"id":"1"}' : '{"ok":false,"error":"Vui lòng nhập nội dung."}');
    });
  });
  const apiPort = await listen(api);
  const ownerOrigin = `http://127.0.0.1:${await listen(owner)}`;
  t.after(() => {
    for (const server of [api, owner]) {
      server.closeAllConnections();
      server.close();
    }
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

  const send = (message) =>
    fetch(`${origin}/api/feedback`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7' },
      body: JSON.stringify({ type: 'bug', message }),
    });
  assert.deepEqual(await (await send('Chương 2 thiếu đoạn')).json(), { ok: true, id: '1' });
  assert.equal(received.length, 1);
  assert.deepEqual([received[0].url, received[0].ip, received[0].body.message], ['/api/feedback', '203.0.113.7', 'Chương 2 thiếu đoạn']);
  const empty = await send('');
  assert.equal(empty.status, 400);
  assert.equal((await empty.json()).error, 'Vui lòng nhập nội dung.');
});

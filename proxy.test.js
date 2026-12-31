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

async function startWeb(t, apiOrigin) {
  const port = await freePort();
  const web = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', IDENTITY_API_ORIGIN: apiOrigin },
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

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

test('API đang ngủ thì trang tự tải lại, không báo là hết truyện', async (t) => {
  const port = await freePort();
  const web = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', IDENTITY_API_ORIGIN: 'http://127.0.0.1:9' },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  t.after(() => web.kill());
  await new Promise((resolve, reject) => {
    web.stdout.once('data', resolve);
    web.once('exit', () => reject(new Error('server.js không khởi động')));
  });
  for (const page of ['/', '/tim-kiem', '/kham-pha/moi', '/the-loai/co-trang', '/truyen/mot-truyen']) {
    const response = await fetch(`http://127.0.0.1:${port}${page}`);
    assert.equal(response.status, 200, page);
    assert.equal(response.headers.get('refresh'), '10', page);
  }
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const { spawn } = require('node:child_process');

const freePort = () =>
  new Promise((resolve) => {
    const probe = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

/** Gọi bằng http.request để giữ nguyên "../": fetch tự rút gọn đường dẫn. */
const get = (port, path) =>
  new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path }, (res) => {
        let size = 0;
        res.on('data', (chunk) => (size += chunk.length));
        res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'] || '', size }));
      })
      .on('error', reject);
  });

test('Chỉ phục vụ file trang web cần, không lộ file cấu hình và mã nguồn', async (t) => {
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

  for (const [path, type] of [
    ['/assets/shelf.css?v=1', /css/],
    ['/assets/brand/qincomic-logo.png', /png/],
    ['/account/auth.js', /javascript/],
    ['/node_modules/pdfjs-dist/build/pdf.min.mjs', /javascript/],
    ['/change-version.js', /javascript/],
    ['/admin', /html/],
  ]) {
    const res = await get(port, path);
    assert.equal(res.status, 200, path);
    assert.match(res.type, type, path);
    assert.ok(res.size > 0, path);
  }

  for (const path of [
    '/.env',
    '/render.yaml',
    '/server.js',
    '/data/feedback.json',
    '/apps/api/prisma/dev.db',
    '/assets/../.env',
    '/assets/..%2f.env',
    '/assets/..%5c.env',
    '/account/../render.yaml',
    '/account/%2e%2e/render.yaml',
    '/assets/%E0%A4%A',
    '/assets',
    '/assets/',
  ]) {
    const res = await get(port, path);
    assert.ok(res.status >= 300, `${path} trả về ${res.status}`);
  }
});

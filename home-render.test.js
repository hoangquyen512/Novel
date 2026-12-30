const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderStoryPage } = require('./home-render');

const story = (chapters, extra = {}) => ({
  slug: 'thu',
  title: 'Thử',
  status: 'completed',
  authorDisplayName: 'QinComic',
  genreName: 'Hiện đại',
  publishedChapters: chapters,
  ...extra,
});
const numbered = (count, title = (n) => `Chương ${n}`) =>
  Array.from({ length: count }, (_, index) => ({ number: index + 1, title: title(index + 1), wordCount: 1200 }));
const names = (html) => [...html.matchAll(/<span class="chapter-name">(.*?)<\/span>/g)].map((match) => match[1]);

test('Tên chương không lặp lại số chương, tên thật thì giữ nguyên', () => {
  const titles = [
    ['Chương 1', ''],
    ['CHƯƠNG 02', ''],
    ['Chương 3: Gặp lại', 'Gặp lại'],
    ['Chương 4 - Mưa', 'Mưa'],
    ['Chương Cuối Cùng (3)', 'Chương Cuối Cùng (3)'],
    ['Chương 60', 'Chương 60'],
    ['Chương 7.5', 'Chương 7.5'],
    ['Hiên nhà', 'Hiên nhà'],
  ];
  const html = renderStoryPage(story(titles.map(([title], index) => ({ number: index + 1, title }))));
  assert.deepEqual(names(html), titles.map(([, name]) => name));
});

test('Tên chương được chặn mã HTML', () => {
  const html = renderStoryPage(story([{ number: 1, title: '<img src=x onerror=alert(1)>' }]));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img src=x'));
});

test('Truyện dài chỉ mở 50 chương đầu nhưng vẫn có đủ liên kết', () => {
  const html = renderStoryPage(story(numbered(120, (n) => `Tên ${n}`)));
  assert.equal((html.match(/<li data-number="\d+" hidden>/g) || []).length, 70);
  assert.equal((html.match(/href="\/truyen\/thu\/chuong\/\d+">\s*<span class="chapter-number">/g) || []).length, 120);
  assert.match(html, /<noscript><style>\.chapters li\[hidden\] \{ display: block; \}/);
  assert.match(html, /href="\/truyen\/thu\/chuong\/1" data-testid="story-read">Đọc từ đầu/);
  assert.match(html, /href="\/truyen\/thu\/chuong\/120" data-testid="story-read-second">Chương cuối/);
});

test('Truyện mà chương nào cũng chỉ có số thì hiện ô số', () => {
  assert.match(renderStoryPage(story(numbered(12))), /class="chapters chapters-tiles"/);
  assert.doesNotMatch(renderStoryPage(story([...numbered(12), { number: 13, title: 'Hiên nhà' }])), /class="chapters chapters-tiles"/);
});

test('Truyện chưa có chương nói rõ và không có nút đọc', () => {
  const html = renderStoryPage(story([]));
  assert.match(html, /Truyện chưa có chương nào/);
  assert.doesNotMatch(html, /data-testid="story-read"/);
});

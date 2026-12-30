const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const {
  isWattpadHost,
  parseWattpadUrl,
  chapterBaseUrl,
  extractPrefetched,
  wattpadGet,
  fetchWattpadStoryInfo,
  fetchWattpadChapter,
} = require('./wattpad');

const PART_URL =
  'https://www.wattpad.com/1379234431-b%C3%A1c-chi%E1%BA%BFn-s%C3%A0-v%C3%A0o-l%C3%B2ng-ta-gi%E1%BB%9Bi-thi%E1%BB%87u';
const FAST = { retryDelayMs: 1 };
const originalGet = axios.get;

afterEach(() => {
  axios.get = originalGet;
});

const helpers = {
  stripHiddenElements() {},
  stripNonTextNoise() {},
  extractParagraphsFromContent($, contentEl) {
    const out = [];
    contentEl.find('p').each((_, el) => {
      const t = $(el).text().trim();
      if (t) out.push(`<p>${t}</p>`);
    });
    return out;
  },
};

function chapterPage({ partId, title, pages, paragraphs }) {
  const prefetched = {
    [`part.${partId}.metadata`]: { data: { id: Number(partId), title, pages } },
  };
  const ps = paragraphs.map(([id, text]) => `<p data-p-id="${id}">${text}</p>`).join('');
  return `<html><head><script>window.prefetched = ${JSON.stringify(prefetched)};</script></head>
<body><h1 class="h2">${title}</h1><pre><div class="trinityAudioPlaceholder"></div>${ps}</pre></body></html>`;
}

describe('isWattpadHost', () => {
  it('matches wattpad.com and subdomains only', () => {
    assert.equal(isWattpadHost('www.wattpad.com'), true);
    assert.equal(isWattpadHost('wattpad.com'), true);
    assert.equal(isWattpadHost('evilwattpad.com'), false);
    assert.equal(isWattpadHost('wattpad.com.evil.net'), false);
  });
});

describe('parseWattpadUrl', () => {
  it('reads a chapter (part) link', () => {
    assert.deepEqual(parseWattpadUrl(PART_URL), { kind: 'part', id: '1379234431' });
    assert.deepEqual(parseWattpadUrl('https://www.wattpad.com/1386756653-x/page/3'), {
      kind: 'part',
      id: '1386756653',
    });
  });

  it('reads a story link', () => {
    assert.deepEqual(parseWattpadUrl('https://www.wattpad.com/story/351425189-b%C3%A1c'), {
      kind: 'story',
      id: '351425189',
    });
  });

  it('rejects other hosts and unknown paths', () => {
    assert.throws(() => parseWattpadUrl('https://example.com/1379234431-x'), /wattpad\.com/);
    assert.throws(() => parseWattpadUrl('https://www.wattpad.com/user/someone'), /Link Wattpad/);
    assert.throws(() => parseWattpadUrl('not a url'), /không hợp lệ/);
  });
});

describe('chapterBaseUrl', () => {
  it('drops /page/N, query and hash but keeps the slug', () => {
    assert.equal(
      chapterBaseUrl('https://www.wattpad.com/1386756653-abc/page/4?x=1#c'),
      'https://www.wattpad.com/1386756653-abc'
    );
  });
});

describe('extractPrefetched', () => {
  it('parses the assigned object even with braces inside strings', () => {
    const html = '<script>window.prefetched = {"a":{"t":"x } { \\" y"},"n":1};var z={};</script>';
    assert.deepEqual(extractPrefetched(html), { a: { t: 'x } { " y' }, n: 1 });
  });

  it('returns null when missing', () => {
    assert.equal(extractPrefetched('<html></html>'), null);
  });
});

describe('wattpadGet', () => {
  it('retries on connection reset then succeeds', async () => {
    let calls = 0;
    axios.get = async () => {
      calls++;
      if (calls < 3) throw Object.assign(new Error('reset'), { code: 'ECONNRESET' });
      return { status: 200, data: 'ok' };
    };
    assert.equal(await wattpadGet('https://www.wattpad.com/1', FAST), 'ok');
    assert.equal(calls, 3);
  });

  it('gives a clear Vietnamese error after all attempts fail', async () => {
    axios.get = async () => {
      throw Object.assign(new Error('reset'), { code: 'ECONNRESET' });
    };
    await assert.rejects(
      wattpadGet('https://www.wattpad.com/1', { ...FAST, maxAttempts: 2 }),
      /Không kết nối được Wattpad sau 2 lần thử/
    );
  });

  it('does not retry a 404', async () => {
    let calls = 0;
    axios.get = async () => {
      calls++;
      return { status: 404, data: '' };
    };
    await assert.rejects(wattpadGet('https://www.wattpad.com/1', FAST), /404/);
    assert.equal(calls, 1);
  });
});

describe('fetchWattpadStoryInfo', () => {
  it('resolves story from a chapter link and lists published parts in order', async () => {
    const requested = [];
    axios.get = async (url) => {
      requested.push(url);
      if (url.includes('/api/v3/story_parts/1379234431')) {
        return { status: 200, data: { id: 1379234431, groupId: '351425189' } };
      }
      if (url.includes('/api/v3/stories/351425189')) {
        return {
          status: 200,
          data: {
            id: '351425189',
            title: '[Bác Chiến] Sà Vào Lòng Ta',
            isPaywalled: false,
            parts: [
              { id: 1379234431, title: 'Giới thiệu', url: PART_URL },
              { id: 2, title: 'Nháp', url: 'https://www.wattpad.com/2-nhap', draft: true },
              { id: 1379786582, title: '01', url: 'https://www.wattpad.com/1379786582-x-01' },
              { id: 3, title: 'Xoá', url: 'https://www.wattpad.com/3-xoa', deleted: true },
            ],
          },
        };
      }
      throw new Error(`unexpected ${url}`);
    };
    const info = await fetchWattpadStoryInfo(PART_URL, FAST);
    assert.equal(info.title, '[Bác Chiến] Sà Vào Lòng Ta');
    assert.equal(info.totalChapters, 2);
    assert.deepEqual(
      info.chapters.map((c) => c.title),
      ['Giới thiệu', '01']
    );
    assert.equal(info.chapters[0].url, PART_URL);
    assert.equal(requested.length, 2);
  });

  it('refuses paywalled stories', async () => {
    axios.get = async () => ({
      status: 200,
      data: { id: '9', title: 'Trả phí', isPaywalled: true, parts: [{ id: 1, title: 'a' }] },
    });
    await assert.rejects(
      fetchWattpadStoryInfo('https://www.wattpad.com/story/9-tra-phi', FAST),
      /trả phí/
    );
  });
});

describe('fetchWattpadChapter', () => {
  it('joins every page of a chapter and skips repeated paragraphs', async () => {
    const base = 'https://www.wattpad.com/1386756653-x-29a';
    const pages = {
      [base]: chapterPage({
        partId: '1386756653',
        title: '29A',
        pages: 3,
        paragraphs: [
          ['a', 'Đoạn một.'],
          ['b', 'Đoạn hai.'],
        ],
      }),
      [`${base}/page/2`]: chapterPage({
        partId: '1386756653',
        title: '29A',
        pages: 3,
        paragraphs: [
          ['b', 'Đoạn hai.'],
          ['c', 'Đoạn ba.'],
        ],
      }),
      [`${base}/page/3`]: chapterPage({
        partId: '1386756653',
        title: '29A',
        pages: 3,
        paragraphs: [['d', 'Đoạn bốn.']],
      }),
    };
    const requested = [];
    axios.get = async (url) => {
      requested.push(url);
      if (!(url in pages)) throw new Error(`unexpected ${url}`);
      return { status: 200, data: pages[url] };
    };
    const result = await fetchWattpadChapter(base, helpers, FAST);
    assert.equal(result.title, '29A');
    assert.equal(
      result.content,
      '<p>Đoạn một.</p>\n<p>Đoạn hai.</p>\n<p>Đoạn ba.</p>\n<p>Đoạn bốn.</p>'
    );
    assert.deepEqual(requested, [base, `${base}/page/2`, `${base}/page/3`]);
  });

  it('stops at the first empty page when page count is unknown', async () => {
    const base = 'https://www.wattpad.com/55-y';
    const noMeta = (ps) =>
      `<pre>${ps.map(([id, t]) => `<p data-p-id="${id}">${t}</p>`).join('')}</pre>`;
    const requested = [];
    axios.get = async (url) => {
      requested.push(url);
      if (url === base) return { status: 200, data: noMeta([['a', 'Một']]) };
      if (url === `${base}/page/2`) return { status: 200, data: noMeta([['b', 'Hai']]) };
      return { status: 200, data: noMeta([]) };
    };
    const result = await fetchWattpadChapter(base, helpers, FAST);
    assert.equal(result.content, '<p>Một</p>\n<p>Hai</p>');
    assert.equal(requested.length, 3);
  });

  it('errors when the chapter has no readable paragraphs', async () => {
    axios.get = async () => ({ status: 200, data: '<html><pre></pre></html>' });
    await assert.rejects(
      fetchWattpadChapter('https://www.wattpad.com/77-z', helpers, FAST),
      /Không tìm thấy nội dung chương/
    );
  });
});

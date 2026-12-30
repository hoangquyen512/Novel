const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const cheerio = require('cheerio');
const axios = require('axios');
const {
  isWordpressHost,
  buildWordpressPublicPostUrl,
  getWordpressSlug,
  collectWordpressChapterLinks,
  fetchWordpressPost,
  htmlToChapterContent,
  fetchWordpressStoryInfo,
  fetchWordpressChapter,
} = require('./wordpress');

describe('isWordpressHost', () => {
  it('matches wordpress.com subdomains', () => {
    assert.equal(isWordpressHost('otruyennhamoctoly.wordpress.com'), true);
    assert.equal(isWordpressHost('foo.wordpress.com'), true);
  });

  it('rejects other hosts', () => {
    assert.equal(isWordpressHost('truyen66.com'), false);
    assert.equal(isWordpressHost('wordpress.org'), false);
  });
});

describe('buildWordpressPublicPostUrl', () => {
  it('builds public API slug URL', () => {
    assert.equal(
      buildWordpressPublicPostUrl('otruyennhamoctoly.wordpress.com', 'hong-bach-song-hi'),
      'https://public-api.wordpress.com/rest/v1.1/sites/otruyennhamoctoly.wordpress.com/posts/slug:hong-bach-song-hi'
    );
  });
});

describe('getWordpressSlug', () => {
  it('takes last path segment', () => {
    assert.equal(
      getWordpressSlug('https://otruyennhamoctoly.wordpress.com/2025/11/05/hong-bach-song-hi/'),
      'hong-bach-song-hi'
    );
    assert.equal(
      getWordpressSlug('https://otruyennhamoctoly.wordpress.com/2025/11/05/hong-bach-song-hi-1/'),
      'hong-bach-song-hi-1'
    );
  });
});

describe('collectWordpressChapterLinks', () => {
  it('keeps TOC order, skips feed/self, keeps uneven slugs', () => {
    const storyUrl = 'https://otruyennhamoctoly.wordpress.com/2025/11/05/hong-bach-song-hi/';
    const html = `
      <a href="${storyUrl}">self</a>
      <a href="${storyUrl}feed/">feed</a>
      <a href="https://otruyennhamoctoly.wordpress.com/2025/11/05/hong-bach-song-hi-1/">01</a>
      <a href="https://otruyennhamoctoly.wordpress.com/2025/11/05/hong-bach-song-hi-03/">03</a>
      <a href="https://otruyennhamoctoly.wordpress.com/2026/01/14/hong-bach-song-hi-phien-ngoai-1/">pn1</a>
      <a href="https://other.example/x">other</a>
    `;
    const $ = cheerio.load(html);
    const chapters = collectWordpressChapterLinks($, storyUrl);
    assert.equal(chapters.length, 3);
    assert.deepEqual(chapters.map((c) => c.title), ['01', '03', 'pn1']);
    assert.match(chapters[1].url, /hong-bach-song-hi-03\/?$/);
  });
});

describe('htmlToChapterContent', () => {
  it('extracts paragraphs and drops share blocks', () => {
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
      cleanPromoParagraph: (t) => t,
      normalizeStoryText: (t) => t,
      escapeHtml: (t) => t,
    };
    const html = `
      <div class="sharedaddy">share</div>
      <p><strong>Chương 1</strong></p>
      <p>Câu chuyện bắt đầu.</p>
    `;
    const content = htmlToChapterContent(html, helpers);
    assert.match(content, /Câu chuyện bắt đầu/);
    assert.doesNotMatch(content, /share/);
  });

  const helpers = {
    stripHiddenElements() {},
    stripNonTextNoise() {},
    extractParagraphsFromContent: ($, contentEl) =>
      contentEl.text().split(/\n+/).map((t) => t.trim()).filter(Boolean),
    cleanPromoParagraph: (t) => t,
    normalizeStoryText: (t) => t,
    escapeHtml: (t) => t,
  };

  it('gộp chú thích <details> thành "[n] …" và giữ dấu [n] trong câu', () => {
    const html = `
      <p>Chuyên trong cục gạch<sup>1</sup>.</p>
      <div><details><summary>[1]</summary>
      <ul>Cùng chữ chuyên</ul>
      <ul>Dòng hai</ul>
      </details></div>
      <p>Cảm giác déjà vu<sup>[2]</sup> nhạt.</p>
      <div><details><summary>[2]</summary>
      <ul>
      <li><span>Từ mượn tiếng Pháp</span></li>
      </ul>
      </details></div>
      <p>Phòng rộng 20 m<sup>3</sup>.</p>
    `;
    assert.deepEqual(htmlToChapterContent(html, helpers).split('\n'), [
      'Chuyên trong cục gạch[1].',
      '[1] Cùng chữ chuyên',
      'Dòng hai',
      'Cảm giác déjà vu[2] nhạt.',
      '[2] Từ mượn tiếng Pháp',
      'Phòng rộng 20 m3.',
    ]);
  });

  it('bỏ đoạn chỉ gồm link sang chương khác cùng blog, giữ link trong câu văn', () => {
    const chapterUrl = 'https://example.wordpress.com/2024/04/06/chuong-5/';
    const html = `
      <p>Xem <a href="https://example.wordpress.com/chuong-1/">chương 1</a> để hiểu thêm.</p>
      <p><a href="https://other.example/x">Nguồn ảnh</a></p>
      <p><a href="https://example.wordpress.com/chuong-4/">Chương 4</a> | <a href="/chuong-6/">Chương 6</a></p>
    `;
    assert.deepEqual(htmlToChapterContent(html, helpers, chapterUrl).split('\n'), [
      'Xem chương 1 để hiểu thêm.',
      'Nguồn ảnh',
    ]);
  });
});

describe('fetchWordpressPost', () => {
  it('throws on 404 with API message', async () => {
    const originalGet = axios.get;
    axios.get = async () => ({
      status: 404,
      data: { error: 'not_found', message: 'Không tìm thấy bài WordPress' },
    });
    try {
      await assert.rejects(
        () => fetchWordpressPost('example.wordpress.com', 'missing-slug'),
        { message: 'Không tìm thấy bài WordPress' }
      );
    } finally {
      axios.get = originalGet;
    }
  });

  it('does not pose as a browser (WordPress.com answers 403 to a Chrome UA)', async () => {
    const originalGet = axios.get;
    let headers;
    axios.get = async (_url, config) => {
      headers = config.headers;
      return { status: 200, data: { title: 'ok' } };
    };
    try {
      await fetchWordpressPost('example.wordpress.com', 'slug');
      assert.ok(headers['User-Agent']);
      assert.doesNotMatch(headers['User-Agent'], /Mozilla|Chrome/);
    } finally {
      axios.get = originalGet;
    }
  });

  it('retries a dropped connection but not a 403', async () => {
    const originalGet = axios.get;
    let calls = 0;
    try {
      axios.get = async () => {
        calls++;
        if (calls < 3) throw Object.assign(new Error('reset'), { code: 'ECONNRESET' });
        return { status: 200, data: { title: 'ok' } };
      };
      const post = await fetchWordpressPost('example.wordpress.com', 'slug', { retryDelayMs: 1 });
      assert.equal(post.title, 'ok');
      assert.equal(calls, 3);

      calls = 0;
      axios.get = async () => {
        calls++;
        return { status: 403, data: '<title>Checking your browser...</title>' };
      };
      await assert.rejects(
        () => fetchWordpressPost('example.wordpress.com', 'slug', { retryDelayMs: 1 }),
        /WordPress API HTTP 403/
      );
      assert.equal(calls, 1);
    } finally {
      axios.get = originalGet;
    }
  });

  it('throws on HTTP 500', async () => {
    const originalGet = axios.get;
    axios.get = async () => ({ status: 500, data: {} });
    try {
      await assert.rejects(
        () => fetchWordpressPost('example.wordpress.com', 'slug', { retryDelayMs: 1 }),
        /WordPress API HTTP 500/
      );
    } finally {
      axios.get = originalGet;
    }
  });
});

describe('fetchWordpressStoryInfo', () => {
  it('returns title and chapters from mocked API', async () => {
    const storyUrl = 'https://otruyennhamoctoly.wordpress.com/2025/11/05/hong-bach-song-hi/';
    const originalGet = axios.get;
    axios.get = async (url) => {
      assert.match(url, /hong-bach-song-hi/);
      return {
        status: 200,
        data: {
          title: 'Hồng Bạch Song Hi',
          content: `
            <a href="https://otruyennhamoctoly.wordpress.com/2025/11/05/hong-bach-song-hi-1/">Chương 1</a>
            <a href="https://otruyennhamoctoly.wordpress.com/2025/11/05/hong-bach-song-hi-2/">Chương 2</a>
          `,
        },
      };
    };
    try {
      const info = await fetchWordpressStoryInfo(storyUrl);
      assert.equal(info.title, 'Hồng Bạch Song Hi');
      assert.equal(info.totalChapters, 2);
      assert.equal(info.totalPages, 1);
      assert.equal(info.chapters.length, 2);
    } finally {
      axios.get = originalGet;
    }
  });

  it('throws when no chapter links in content', async () => {
    const storyUrl = 'https://example.wordpress.com/story/';
    const originalGet = axios.get;
    axios.get = async () => ({
      status: 200,
      data: { title: 'Empty', content: '<p>No links</p>' },
    });
    try {
      await assert.rejects(
        () => fetchWordpressStoryInfo(storyUrl),
        /Không tìm thấy danh sách chương/
      );
    } finally {
      axios.get = originalGet;
    }
  });
});

describe('fetchWordpressChapter', () => {
  it('reports a password-protected chapter instead of returning the form', async () => {
    const originalGet = axios.get;
    axios.get = async () => ({
      status: 200,
      data: { title: 'Chương 9', content: '<form class="post-password-form"><p>Mật khẩu</p></form>' },
    });
    try {
      await assert.rejects(
        () => fetchWordpressChapter('https://example.wordpress.com/chuong-9/', {}),
        /Chương 9.*mật khẩu/
      );
    } finally {
      axios.get = originalGet;
    }
  });

  it('returns title and cleaned content', async () => {
    const chapterUrl = 'https://example.wordpress.com/chapter-1/';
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
      cleanPromoParagraph: (t) => t,
      normalizeStoryText: (t) => t,
      escapeHtml: (t) => t,
    };
    const originalGet = axios.get;
    axios.get = async () => ({
      status: 200,
      data: {
        title: 'Chương 1',
        content: '<div class="sharedaddy">share</div><p>Nội dung chương.</p>',
      },
    });
    try {
      const result = await fetchWordpressChapter(chapterUrl, helpers);
      assert.equal(result.title, 'Chương 1');
      assert.match(result.content, /Nội dung chương/);
      assert.doesNotMatch(result.content, /share/);
    } finally {
      axios.get = originalGet;
    }
  });
});

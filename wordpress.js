const cheerio = require('cheerio');
const axios = require('axios');
const { URL } = require('url');

function isWordpressHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  return /(^|\.)wordpress\.com$/i.test(host);
}

function buildWordpressPublicPostUrl(hostname, slug) {
  const host = String(hostname || '').toLowerCase();
  const safeSlug = encodeURIComponent(String(slug || '').trim());
  return `https://public-api.wordpress.com/rest/v1.1/sites/${host}/posts/slug:${safeSlug}`;
}

function getWordpressSlug(rawUrl) {
  const pathname = new URL(rawUrl).pathname.replace(/\/+$/, '');
  const parts = pathname.split('/').filter(Boolean);
  if (!parts.length) throw new Error('URL WordPress không hợp lệ');
  return decodeURIComponent(parts[parts.length - 1]);
}

function normalizeUrlKey(rawUrl) {
  try {
    const u = new URL(rawUrl);
    u.hash = '';
    let path = u.pathname.replace(/\/+$/, '') || '/';
    return `${u.origin}${path}`.toLowerCase();
  } catch {
    return '';
  }
}

function collectWordpressChapterLinks($, storyUrl) {
  const storyHost = new URL(storyUrl).hostname.toLowerCase();
  const selfKey = normalizeUrlKey(storyUrl);
  const chapters = [];
  const seen = new Set();

  $('a[href]').each((_, el) => {
    const href = ($(el).attr('href') || '').trim();
    if (!href) return;

    let abs;
    try {
      abs = new URL(href, storyUrl).href;
    } catch {
      return;
    }

    let parsed;
    try {
      parsed = new URL(abs);
    } catch {
      return;
    }

    if (parsed.hostname.toLowerCase() !== storyHost) return;
    if (/\/feed\/?/i.test(parsed.pathname)) return;
    if (/\/comment-page-/i.test(parsed.pathname)) return;
    if (parsed.hash && /comment/i.test(parsed.hash)) return;

    const key = normalizeUrlKey(abs);
    if (!key || key === selfKey || seen.has(key)) return;

    const title = $(el).text().replace(/\s+/g, ' ').trim() || getWordpressSlug(abs);
    if (!title) return;

    seen.add(key);
    const url = abs.endsWith('/') ? abs : `${abs}/`;
    chapters.push({ title, url });
  });

  return chapters;
}

// Khai đúng là công cụ, không giả trình duyệt: UA Chrome bị WordPress.com trả
// 403 "Checking your browser..." (đòi chạy JavaScript) dù đây là API công khai.
const API_HEADERS = {
  'User-Agent': 'QinComic-Downloader/1.0',
  Accept: 'application/json',
};

const RETRYABLE_CODES = new Set(['ECONNRESET', 'ECONNABORTED', 'ETIMEDOUT', 'EAI_AGAIN', 'EPIPE']);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Retry lỗi mạng/429/5xx; 403/404 báo ngay. `retryDelayMs` cho phép test chạy nhanh. */
async function fetchWordpressPost(hostname, slug, { maxAttempts = 4, retryDelayMs = 1000 } = {}) {
  const url = buildWordpressPublicPostUrl(hostname, slug);
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response = null;
    try {
      response = await axios.get(url, {
        headers: API_HEADERS,
        timeout: 30000,
        validateStatus: () => true,
      });
    } catch (err) {
      if (!RETRYABLE_CODES.has(err.code)) throw err;
      lastError = new Error(`Không kết nối được WordPress.com (${err.code}).`);
    }
    if (response) {
      const { status, data } = response;
      if (status === 429 || status >= 500) {
        lastError = new Error(`WordPress API HTTP ${status} — tạm chặn hoặc lỗi máy chủ.`);
      } else if (status === 404 || data?.error) {
        throw new Error(data?.message || 'Không tìm thấy bài WordPress');
      } else if (status >= 400) {
        throw new Error(`WordPress API HTTP ${status}`);
      } else {
        return data;
      }
    }
    if (attempt < maxAttempts) await sleep(retryDelayMs * Math.pow(2, attempt - 1));
  }
  throw lastError;
}

function decodeBasicEntities(text) {
  return cheerio.load(`<span>${text || ''}</span>`)('span').text().replace(/\s+/g, ' ').trim();
}

const FOOTNOTE_MARK = /^\s*\[?(\d+)\]?\s*$/;

function firstTextNode($, el) {
  for (const node of $(el).contents().toArray()) {
    if (node.type === 'text' && node.data.trim()) return node;
    const inner = node.type === 'tag' ? firstTextNode($, node) : null;
    if (inner) return inner;
  }
  return null;
}

/**
 * Chú thích kiểu "gạch<sup>1</sup>" + <details><summary>[1]</summary>…</details>:
 * lấy chữ trần sẽ ra "gạch1" và một dòng "[1]" trơ trọi. Đổi thành "gạch[1]" và "[1] …".
 */
function inlineFootnotes($, contentEl) {
  const numbers = new Set();
  contentEl.find('details').each((_, el) => {
    const summary = $(el).children('summary');
    const mark = summary.text().match(FOOTNOTE_MARK);
    if (!mark) return;
    summary.remove();
    const note = firstTextNode($, el);
    if (note) note.data = `[${mark[1]}] ${note.data.trimStart()}`;
    numbers.add(mark[1]);
  });
  // Chỉ đổi số mũ có chú thích tương ứng, không đụng "m<sup>2</sup>".
  contentEl.find('sup').each((_, el) => {
    const mark = $(el).text().match(FOOTNOTE_MARK);
    if (mark && numbers.has(mark[1])) $(el).replaceWith(`[${mark[1]}]`);
  });
}

/** Bỏ đoạn chỉ gồm link sang bài khác cùng blog ("Chương 6", "Trước | Sau"). */
function stripChapterNavigation($, contentEl, chapterUrl) {
  if (!chapterUrl) return;
  const host = new URL(chapterUrl).hostname.toLowerCase();
  contentEl.find('p').each((_, el) => {
    const links = $(el).find('a[href]').toArray();
    if (!links.length) return;
    const sameBlog = links.every((a) => {
      try {
        return new URL($(a).attr('href'), chapterUrl).hostname.toLowerCase() === host;
      } catch {
        return false;
      }
    });
    if (!sameBlog) return;
    const rest = $(el).clone();
    rest.find('a[href]').remove();
    if (!/[\p{L}\p{N}]/u.test(rest.text())) $(el).remove();
  });
}

function htmlToChapterContent(html, helpers, chapterUrl) {
  const $ = cheerio.load(`<div id="wp-chapter">${html || ''}</div>`);
  const contentEl = $('#wp-chapter').clone();

  contentEl
    .find(
      [
        '.sharedaddy',
        '.jp-relatedposts',
        '.wp-block-jetpack-wordads',
        '.wordads-ad-wrapper',
        '.code-block',
        'nav',
        'aside',
        'header',
        'footer',
        '.entry-meta',
      ].join(', ')
    )
    .remove();

  stripChapterNavigation($, contentEl, chapterUrl);
  inlineFootnotes($, contentEl);
  helpers.stripHiddenElements($, contentEl);
  helpers.stripNonTextNoise($, contentEl);

  const paragraphs = helpers.extractParagraphsFromContent($, contentEl);
  let content = paragraphs.length ? paragraphs.join('\n') : '';
  if (!content) {
    const rawText = helpers.cleanPromoParagraph(helpers.normalizeStoryText(contentEl.text()));
    content = rawText ? `<p>${helpers.escapeHtml(rawText)}</p>` : '';
  }
  return content;
}

async function fetchWordpressStoryInfo(storyUrl) {
  const hostname = new URL(storyUrl).hostname;
  const slug = getWordpressSlug(storyUrl);
  const post = await fetchWordpressPost(hostname, slug);

  const title = decodeBasicEntities(post.title || '') || slug;
  const $ = cheerio.load(post.content || '');
  const chapters = collectWordpressChapterLinks($, storyUrl);

  if (!chapters.length) {
    throw new Error('Không tìm thấy danh sách chương trên WordPress.com');
  }

  return {
    title,
    totalChapters: chapters.length,
    totalPages: 1,
    chapters,
  };
}

async function fetchWordpressChapter(chapterUrl, helpers) {
  const hostname = new URL(chapterUrl).hostname;
  const slug = getWordpressSlug(chapterUrl);
  const post = await fetchWordpressPost(hostname, slug);
  const title = decodeBasicEntities(post.title || '') || slug;
  // Bài bị khoá chỉ trả form nhập mật khẩu — báo rõ, không vượt khoá.
  if (post.password || /post-password-form/.test(post.content || '')) {
    throw new Error(`"${title}" bị tác giả đặt mật khẩu — công cụ không tải được chương này.`);
  }
  const content = htmlToChapterContent(post.content || '', helpers, chapterUrl);

  if (!content) {
    throw new Error('Không tìm thấy nội dung chương trên WordPress.com');
  }

  return { title, content };
}

module.exports = {
  isWordpressHost,
  buildWordpressPublicPostUrl,
  getWordpressSlug,
  collectWordpressChapterLinks,
  fetchWordpressPost,
  htmlToChapterContent,
  fetchWordpressStoryInfo,
  fetchWordpressChapter,
};

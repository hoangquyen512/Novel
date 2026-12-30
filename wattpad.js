const cheerio = require('cheerio');
const axios = require('axios');
const https = require('https');
const { URL } = require('url');

// Giữ kết nối TLS để tái sử dụng: lỗi hay xảy ra lúc bắt tay kết nối mới (ECONNRESET/treo).
const keepAliveAgent = new https.Agent({ keepAlive: true, maxSockets: 2, keepAliveMsecs: 15000 });

/**
 * Wattpad: mục lục lấy qua API v3 công khai, nội dung chương lấy từ trang đọc
 * (mỗi chương chia nhiều trang `/page/N`, mỗi trang chứa `pre > p[data-p-id]`).
 * Endpoint apiv2 storytext bị chặn với client không phải trình duyệt nên không dùng.
 * Truyện trả phí (isPaywalled) bị từ chối — công cụ không vượt paywall.
 */

const WATTPAD_ORIGIN = 'https://www.wattpad.com';
const MAX_PAGES_PER_CHAPTER = 60;

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
};

function isWattpadHost(hostname) {
  return /(^|\.)wattpad\.com$/i.test(String(hostname || ''));
}

/**
 * /story/351425189-slug        → { kind: 'story', id: '351425189' }
 * /1379234431-slug[/page/2]    → { kind: 'part',  id: '1379234431' }
 */
function parseWattpadUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Link Wattpad không hợp lệ');
  }
  if (!isWattpadHost(parsed.hostname)) {
    throw new Error('Link không thuộc wattpad.com');
  }
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments[0] === 'story' && segments[1]) {
    const m = /^(\d+)/.exec(segments[1]);
    if (m) return { kind: 'story', id: m[1] };
  }
  if (segments[0]) {
    const m = /^(\d+)(-|$)/.exec(segments[0]);
    if (m) return { kind: 'part', id: m[1] };
  }
  throw new Error('Link Wattpad cần là trang truyện (/story/…) hoặc trang chương (/123456-…)');
}

/** Bỏ query/hash và đuôi /page/N để ghép trang tiếp theo. */
function chapterBaseUrl(rawUrl) {
  const parsed = new URL(String(rawUrl).trim());
  const segments = parsed.pathname.split('/').filter(Boolean);
  return `${WATTPAD_ORIGIN}/${segments[0]}`;
}

const RETRYABLE_CODES = new Set([
  'ECONNRESET',
  'ECONNABORTED',
  'ETIMEDOUT',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EPIPE',
]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * GET có retry: kết nối tới Wattpad hay bị reset/treo giữa chừng, và có thể bị 429/5xx.
 * `retryDelayMs` cho phép test chạy nhanh.
 */
async function wattpadGet(url, { json = false, maxAttempts = 8, retryDelayMs = 1000 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await axios.get(url, {
        headers: {
          ...HEADERS,
          Accept: json ? 'application/json' : 'text/html,application/xhtml+xml,*/*;q=0.8',
          Referer: `${WATTPAD_ORIGIN}/`,
        },
        // Lần thành công thường < 2s; treo lâu hơn thì cắt sớm để thử lại.
        timeout: 12000,
        httpsAgent: keepAliveAgent,
        maxRedirects: 5,
        responseType: json ? 'json' : 'text',
        validateStatus: () => true,
      });
      const status = response.status;
      if (status === 404) {
        throw Object.assign(new Error('Không tìm thấy truyện/chương trên Wattpad (404).'), {
          fatal: true,
        });
      }
      if (status === 429 || status >= 500) {
        lastError = new Error(`Wattpad tạm chặn hoặc lỗi máy chủ (HTTP ${status}).`);
      } else if (status >= 400) {
        throw Object.assign(new Error(`Wattpad từ chối yêu cầu (HTTP ${status}).`), { fatal: true });
      } else {
        return response.data;
      }
    } catch (error) {
      if (error.fatal) throw error;
      if (error.code && !RETRYABLE_CODES.has(error.code)) throw error;
      lastError = error;
    }
    if (attempt < maxAttempts) {
      await sleep(Math.min(15000, retryDelayMs * Math.pow(2, attempt - 1)));
    }
  }
  const reason = lastError?.code || lastError?.message || 'không rõ';
  throw new Error(
    `Không kết nối được Wattpad sau ${maxAttempts} lần thử (${reason}). Mạng có thể đang chặn wattpad.com — thử lại sau hoặc đổi mạng/VPN.`
  );
}

function asObject(data) {
  if (data && typeof data === 'object') return data;
  try {
    return JSON.parse(String(data || ''));
  } catch {
    throw new Error('Wattpad trả dữ liệu không đọc được.');
  }
}

async function resolveStoryId(rawUrl, opts) {
  const ref = parseWattpadUrl(rawUrl);
  if (ref.kind === 'story') return ref.id;
  const part = asObject(
    await wattpadGet(`${WATTPAD_ORIGIN}/api/v3/story_parts/${ref.id}?fields=id,groupId`, {
      ...opts,
      json: true,
    })
  );
  if (!part.groupId) throw new Error('Không xác định được truyện chứa chương này trên Wattpad.');
  return String(part.groupId);
}

async function fetchWattpadStoryInfo(storyUrl, opts = {}) {
  const storyId = await resolveStoryId(storyUrl, opts);
  const fields = 'id,title,isPaywalled,parts(id,title,url,draft,deleted)';
  const story = asObject(
    await wattpadGet(`${WATTPAD_ORIGIN}/api/v3/stories/${storyId}?fields=${encodeURIComponent(fields)}`, {
      ...opts,
      json: true,
    })
  );
  if (story.isPaywalled) {
    throw new Error('Truyện này là truyện trả phí trên Wattpad — công cụ không hỗ trợ tải.');
  }
  const chapters = (Array.isArray(story.parts) ? story.parts : [])
    .filter((p) => p && p.id && !p.draft && !p.deleted)
    .map((p) => ({
      title: String(p.title || '').replace(/\s+/g, ' ').trim() || `Chương ${p.id}`,
      url: p.url || `${WATTPAD_ORIGIN}/${p.id}`,
    }));
  if (!chapters.length) {
    throw new Error('Không tìm thấy chương nào trên Wattpad.');
  }
  return {
    title: String(story.title || '').trim() || `Wattpad ${storyId}`,
    totalChapters: chapters.length,
    totalPages: 1,
    chapters,
  };
}

/** Lấy object gán cho `window.prefetched = {...};` (đếm ngoặc, bỏ qua chuỗi). */
function extractPrefetched(html) {
  const marker = String(html || '').indexOf('window.prefetched');
  if (marker < 0) return null;
  const start = html.indexOf('{', marker);
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/** Metadata của chương (title, pages) từ prefetched; null nếu không có. */
function readPartMetadata(html, partId) {
  const prefetched = extractPrefetched(html);
  if (!prefetched) return null;
  const entry = prefetched[`part.${partId}.metadata`];
  return entry && entry.data ? entry.data : null;
}

function collectParagraphs($, seen, out) {
  let added = 0;
  $('pre p[data-p-id]').each((_, el) => {
    const id = $(el).attr('data-p-id');
    if (!id || seen.has(id)) return;
    seen.add(id);
    out.push($.html(el));
    added++;
  });
  return added;
}

async function fetchWattpadChapter(chapterUrl, helpers, opts = {}) {
  const ref = parseWattpadUrl(chapterUrl);
  if (ref.kind !== 'part') {
    throw new Error('Link chương Wattpad không hợp lệ.');
  }
  const base = chapterBaseUrl(chapterUrl);
  const firstUrl = String(chapterUrl).replace(/\/page\/\d+\/?$/, '');
  const firstHtml = await wattpadGet(firstUrl, opts);
  const $first = cheerio.load(firstHtml);
  const meta = readPartMetadata(firstHtml, ref.id);

  const title =
    String(meta?.title || '').trim() ||
    $first('h1').first().text().replace(/\s+/g, ' ').trim() ||
    `Chương ${ref.id}`;

  const seen = new Set();
  const blocks = [];
  collectParagraphs($first, seen, blocks);

  const knownPages = Number.isInteger(meta?.pages) && meta.pages > 0 ? meta.pages : null;
  const lastPage = Math.min(knownPages || MAX_PAGES_PER_CHAPTER, MAX_PAGES_PER_CHAPTER);
  for (let page = 2; page <= lastPage; page++) {
    const html = await wattpadGet(`${base}/page/${page}`, opts);
    const added = collectParagraphs(cheerio.load(html), seen, blocks);
    // Không biết số trang → dừng khi trang không còn đoạn mới.
    if (!knownPages && added === 0) break;
  }

  if (!blocks.length) {
    throw new Error('Không tìm thấy nội dung chương trên Wattpad (có thể chương bị khóa hoặc cần đăng nhập).');
  }

  const $ = cheerio.load(`<div id="wattpad-chapter">${blocks.join('')}</div>`);
  const contentEl = $('#wattpad-chapter');
  helpers.stripHiddenElements($, contentEl);
  helpers.stripNonTextNoise($, contentEl);
  const paragraphs = helpers.extractParagraphsFromContent($, contentEl);
  const content = paragraphs.join('\n');
  if (!content) {
    throw new Error('Chương Wattpad không có nội dung chữ.');
  }
  return { title, content };
}

module.exports = {
  isWattpadHost,
  parseWattpadUrl,
  chapterBaseUrl,
  extractPrefetched,
  readPartMetadata,
  wattpadGet,
  fetchWattpadStoryInfo,
  fetchWattpadChapter,
};

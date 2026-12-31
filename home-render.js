const { ownChapterTitle } = require('./account/chapter-title');

const STATUS = { ongoing: 'Đang ra', completed: 'Hoàn thành', hiatus: 'Tạm dừng' };

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function statusLabel(status) {
  return STATUS[status] || '';
}

function verticalCard(story) {
  const label = statusLabel(story.status);
  return `<a class="card" href="/truyen/${encodeURIComponent(story.slug)}" data-testid="home-story-${escapeHtml(story.slug)}">
    <span class="cover"><img src="${escapeHtml(story.coverUrl || '')}" alt="" width="120" height="180" /></span>
    <strong data-testid="story-card-title">${escapeHtml(story.title)}</strong>
    <em>${escapeHtml(story.authorDisplayName || '')}</em>
    ${label ? `<small>${escapeHtml(label)}</small>` : ''}
  </a>`;
}

function rail(testId, title, items, moreHref, moreId) {
  if (!items || !items.length) return '';
  return `<section class="block" data-testid="${testId}" data-rail aria-label="${escapeHtml(title)}">
    <div class="head">
      <h2>${escapeHtml(title)}</h2>
      <a href="${moreHref}" data-testid="${moreId}">Xem thêm</a>
    </div>
    <div class="scroller">${items.map(verticalCard).join('')}</div>
    <button type="button" class="rail-next" aria-label="Xem truyện tiếp theo trong ${escapeHtml(title)}" hidden>›</button>
  </section>`;
}

/** Trang trống hoặc không tìm thấy: nói rõ chuyện gì và đưa một lối đi tiếp. */
function emptyState({ testId, title, text, href = '/', action = 'Về trang chủ' }) {
  return `<section class="shelf-state" data-testid="${testId}">
        <img class="shelf-state-mark" src="/assets/brand/qincomic-logo.png?v=2" width="72" height="72" alt="" />
        <h2>${escapeHtml(title)}</h2>
        <p>${escapeHtml(text)}</p>
        <p class="shelf-state-actions"><a class="pill pill-primary" href="${href}">${escapeHtml(action)}</a></p>
      </section>`;
}

function genreLinks(genres, current) {
  return genres
    .map(
      (genre) =>
        `<a class="genre" href="/the-loai/${encodeURIComponent(genre.slug)}"${genre.slug === current ? ' aria-current="page"' : ''} data-testid="home-genre-${escapeHtml(genre.slug)}">${escapeHtml(genre.name)}</a>`,
    )
    .join('');
}

/** `current`: mục đang mở ở thanh dưới ('home' hoặc 'search'); `query`: chữ vừa tìm. */
function pageShell({ title, main, rootTestId, admin, current = '', query = '' }) {
  const here = (name) => (current === name ? ' aria-current="page"' : '');
  return `<!DOCTYPE html>
<html lang="vi" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <link rel="icon" href="/assets/favicon.png?v=2" type="image/png" />
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Sora:wght@600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/shelf.css?v=16" />
</head>
<body>
  <div class="app" data-testid="${rootTestId || 'shelf-page'}">
    <header class="top">
      <a class="brand" href="/" data-testid="brand"><img src="/assets/brand/qincomic-logo.png?v=2" width="36" height="36" alt="" /><span>Qin<span class="brand-accent">Comic</span></span></a>
      <form class="search" action="/tim-kiem" method="get" role="search" data-testid="home-search-form">
        <label class="sr" for="q">Tìm truyện, tác giả</label>
        <input id="q" name="q" type="search" value="${escapeHtml(query)}" placeholder="Tìm truyện, tác giả" data-testid="home-search" autocomplete="off" enterkeyhint="search" />
      </form>
      <nav class="account account-links" aria-label="Tùy chọn">
        ${admin ? '<a class="pill pill-primary" href="/admin" data-testid="nav-admin">Quản trị</a>' : ''}
        <a class="pill header-feedback" href="/gop-y" data-testid="nav-feedback">Góp ý</a>
      </nav>
    </header>
    <main>
      ${main}
    </main>
    <nav class="dock" data-testid="bottom-nav" aria-label="Điều hướng">
      <a href="/" data-testid="dock-explore"${here('home')}>Khám phá</a>
      ${admin ? '<a href="/admin" data-testid="dock-admin">Quản trị</a>' : `<a href="/tim-kiem" id="dockMiddle" data-testid="dock-search"${here('search')}>Tìm kiếm</a>`}
      <a href="/gop-y" data-testid="dock-feedback">Góp ý</a>
    </nav>
  </div>
  <script src="/account/auth.js?v=3"></script>
  <script src="/assets/shelf.js?v=15"></script>
</body>
</html>`;
}

/** Máy chủ đang thức dậy: shelf.js hỏi lại chính trang này rồi tự mở khi có nội dung hoặc được chuyển đi. */
function renderWakingPage({
  admin,
  current,
  query,
  heading = 'Đang mở kệ truyện',
  text = 'Lâu rồi mới có người ghé nên kệ cần khoảng một phút để mở. Trang sẽ tự hiện truyện khi xong.',
  href = '',
} = {}) {
  return pageShell({
    title: `${heading} — QinComic`,
    rootTestId: 'waking-page',
    admin,
    current,
    query,
    main: `<section class="shelf-state" data-waking data-testid="shelf-waking" aria-labelledby="waking-title">
        <img class="shelf-state-mark" src="/assets/brand/qincomic-logo.png?v=2" width="72" height="72" alt="" />
        <h1 id="waking-title">${escapeHtml(heading)}</h1>
        <p id="wakingText" role="status">${escapeHtml(text)}</p>
        <div class="waking-bar" aria-hidden="true"></div>
        <p class="shelf-state-actions"><a class="pill" href="${escapeHtml(href)}">${href ? 'Mở thẳng trang đó' : 'Tải lại ngay'}</a></p>
        <noscript><meta http-equiv="refresh" content="10" /></noscript>
      </section>`,
  });
}

function renderHomePage(home, admin) {
  const data = home || {};
  const banners = (data.featuredBanners || [])
    .map(
      (banner) =>
        `<a class="banner" href="${escapeHtml(banner.href)}" data-testid="home-banner"><img src="${escapeHtml(banner.imageUrl)}" alt="${escapeHtml(banner.alt || banner.title)}" width="1200" height="450" /></a>`,
    )
    .join('');
  const genres = genreLinks(data.genres || []);
  const rails = [
    banners ? `<section class="block" data-testid="home-banners" aria-label="Đề cử"><h2>Đề cử</h2>${banners}</section>` : '',
    rail('home-new', 'Truyện mới', data.newStories, '/kham-pha/moi', 'home-more-new'),
    rail('home-trending', 'Truyện hot', data.trendingStories, '/kham-pha/hot', 'home-more-hot'),
    rail('home-updated', 'Mới cập nhật', data.recentlyUpdated, '/kham-pha/cap-nhat', 'home-more-updated'),
    genres
      ? `<section class="block" data-testid="home-genres" aria-labelledby="genres-title"><h2 id="genres-title">Thể loại</h2><div class="genres">${genres}</div></section>`
      : '',
  ].join('');
  const empty =
    !rails.trim()
      ? `<section class="shelf-state" data-testid="home-empty" aria-labelledby="home-empty-title">
        <img class="shelf-state-mark" src="/assets/brand/qincomic-logo.png?v=2" width="72" height="72" alt="" />
        <h2 id="home-empty-title">Kệ còn trống</h2>
        <p>Chưa có truyện công khai để bày. Quay lại sau, hoặc tìm theo tên khi đã có trên kệ.</p>
        <p class="shelf-state-actions">
          <a class="pill pill-primary" href="/tim-kiem" data-testid="home-empty-search">Tìm truyện</a>
        </p>
      </section>`
      : '';
  return pageShell({
    title: 'QinComic',
    current: 'home',
    rootTestId: 'home',
    admin,
    main: `<section class="block" id="continueSlot" hidden></section>${empty}${rails}`,
  });
}

/** `empty` là phần hiện khi danh sách trống; `lead` là dòng dưới tiêu đề. */
function renderListPage({ title, items, testId, admin, lead, empty, genres = [], genre, query, current }) {
  const body = items.length
    ? `<div class="grid" data-testid="${testId}">${items.map(verticalCard).join('')}</div>`
    : emptyState({ testId: 'list-empty', ...empty });
  return pageShell({
    title: `${title} — QinComic`,
    rootTestId: 'list-page',
    admin,
    current,
    query,
    main: `<p class="back"><a href="/">← Trang chủ</a></p>
      <h1>${escapeHtml(title)}</h1>
      ${genres.length ? `<nav class="genres list-genres" aria-label="Thể loại">${genreLinks(genres, genre)}</nav>` : ''}
      ${lead ? `<p class="list-lead">${escapeHtml(lead)}</p>` : ''}
      ${body}`,
  });
}

const CHAPTERS_PER_RANGE = 50;

function chapterHref(slug, number) {
  return `/truyen/${encodeURIComponent(slug)}/chuong/${encodeURIComponent(number)}`;
}

function chapterSection(story, chapters) {
  if (!chapters.length) return '<p class="empty" data-testid="chapters-empty">Truyện chưa có chương nào.</p>';
  const names = chapters.map(ownChapterTitle);
  const tiles = names.every((name) => !name);
  const rows = chapters
    .map((chapter, index) => {
      const number = escapeHtml(chapter.number);
      const words = chapter.wordCount ? `${chapter.wordCount.toLocaleString('vi-VN')} từ` : '';
      return `<li data-number="${number}"${index >= CHAPTERS_PER_RANGE ? ' hidden' : ''}><a href="${chapterHref(story.slug, chapter.number)}">
        <span class="chapter-number"><span class="chapter-word">Chương </span>${number}</span>
        <span class="chapter-name">${escapeHtml(names[index])}</span>
        <span class="chapter-note">${tiles ? '' : words}</span>
      </a></li>`;
    })
    .join('');
  return `<section class="chapter-section" id="chapterSection" data-slug="${escapeHtml(story.slug)}" data-range="${CHAPTERS_PER_RANGE}" aria-labelledby="chapterHeading" data-testid="chapter-section">
      <div class="chapter-head">
        <h2 id="chapterHeading">Danh sách chương</h2>
        <form class="chapter-find" id="chapterFind" role="search" hidden>
          <label class="sr" for="chapterQuery">Tìm chương theo số hoặc tên</label>
          <input id="chapterQuery" type="search" placeholder="Tìm chương: số hoặc tên" autocomplete="off" enterkeyhint="go" data-testid="chapter-query" />
        </form>
        <button type="button" class="pill" id="chapterReverse" aria-pressed="false" hidden data-testid="chapter-reverse">Đảo thứ tự</button>
      </div>
      <div class="chapter-ranges" id="chapterRanges" role="group" aria-label="Nhóm chương" hidden data-testid="chapter-ranges"></div>
      <p class="chapter-status" id="chapterStatus" role="status"></p>
      <ol class="chapters${tiles ? ' chapters-tiles' : ''}" id="chapterList" role="list">${rows}</ol>
      <button type="button" class="pill chapter-more" id="chapterMore" hidden data-testid="chapter-more"></button>
      <noscript><style>.chapters li[hidden] { display: block; }</style></noscript>
    </section>`;
}

function renderStoryPage(story, admin) {
  if (!story) {
    return pageShell({
      admin,
      title: 'Không tìm thấy truyện — QinComic',
      main: emptyState({ testId: 'story-missing', title: 'Không tìm thấy truyện này', text: 'Truyện đã được gỡ hoặc đường dẫn chưa đúng.' }),
    });
  }
  const chapters = story.publishedChapters || [];
  const summary = String(story.description || story.summary || '').trim();
  const facts = [statusLabel(story.status), chapters.length ? `${chapters.length} chương` : '', story.genreName].filter(Boolean);
  const first = chapters[0];
  const last = chapters[chapters.length - 1];
  const lastLabel = story.status === 'completed' ? 'Chương cuối' : 'Chương mới nhất';
  const actions = first
    ? `<p class="detail-actions">
          <a class="pill pill-primary" id="readMain" href="${chapterHref(story.slug, first.number)}" data-testid="story-read">Đọc từ đầu</a>
          ${last !== first ? `<a class="pill" id="readSecond" href="${chapterHref(story.slug, last.number)}" data-testid="story-read-second">${lastLabel}</a>` : ''}
        </p>`
    : '';
  return pageShell({
    title: `${story.title} — QinComic`,
    admin,
    main: `<article class="detail" data-testid="story-page">
      <p class="back"><a href="/">← Trang chủ</a></p>
      <div class="detail-row">
        <img src="${escapeHtml(story.coverUrl || story.coverHeaderUrl || '')}" alt="" width="160" height="240" />
        <div class="detail-info">
          <h1 data-testid="story-card-title">${escapeHtml(story.title)}</h1>
          <p class="detail-author">${escapeHtml(story.authorDisplayName || '')}</p>
          <p class="detail-facts">${facts.map(escapeHtml).join(' · ')}</p>
        </div>
        ${actions}
      </div>
      ${summary ? `<p class="detail-summary">${escapeHtml(summary)}</p>` : ''}
      ${chapterSection(story, chapters)}
    </article>`,
  });
}

async function loadHome(axios, origin, cookieHeader) {
  return apiJson(axios, origin, '/api/v1/home', cookieHeader);
}

async function loadSection(axios, origin, cookieHeader, section) {
  const data = await apiJson(axios, origin, `/api/v1/discovery/sections/${encodeURIComponent(section)}`, cookieHeader);
  return data && data.items ? data.items : [];
}

async function loadSearch(axios, origin, cookieHeader, q) {
  const data = await apiJson(axios, origin, `/api/v1/discovery/search?q=${encodeURIComponent(q)}`, cookieHeader);
  return data && data.items ? data.items : [];
}

async function loadGenre(axios, origin, cookieHeader, slug) {
  const [genres, stories] = await Promise.all([
    apiJson(axios, origin, '/api/v1/genres', cookieHeader),
    apiJson(axios, origin, `/api/v1/stories?genre=${encodeURIComponent(slug)}&pageSize=50`, cookieHeader),
  ]);
  const genre = ((genres && genres.items) || []).find((item) => item.slug === slug);
  return { name: genre ? genre.name : '', genres: (genres && genres.items) || [], items: (stories && stories.items) || [] };
}

async function loadStory(axios, origin, cookieHeader, slug) {
  const data = await apiJson(axios, origin, `/api/v1/stories/${encodeURIComponent(slug)}`, cookieHeader);
  return data;
}

async function apiJson(axios, origin, path, cookieHeader) {
  const headers = { accept: 'application/json' };
  if (cookieHeader) headers.cookie = cookieHeader;
  const res = await axios.get(new URL(path, origin).toString(), {
    headers,
    validateStatus: () => true,
    timeout: 8000,
  });
  if (res.status === 200) return res.data;
  // Render trả 502 ngay lập tức khi API đang ngủ: đó là "chưa sẵn sàng", không phải "không có truyện".
  if (res.status >= 500 || res.status === 429) throw new Error(`API trả ${res.status} cho ${path}`);
  return null;
}

module.exports = {
  renderWakingPage,
  renderHomePage,
  renderListPage,
  renderStoryPage,
  loadHome,
  loadSection,
  loadSearch,
  loadGenre,
  loadStory,
};

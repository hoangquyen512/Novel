const waking = document.querySelector('[data-waking]');
if (waking) {
  const since = Date.now();
  const check = async () => {
    // Hỏi lại đúng trang đang mở: chỉ tải lại khi nó đã có nội dung, nên không bao giờ tải lại vòng vòng.
    // Bị chuyển đi nơi khác cũng là đã sẵn sàng; không đi theo vì trang kia ở địa chỉ khác.
    const html = await fetch(location.href, { cache: 'no-store', redirect: 'manual' }).then(
      (res) => (res.type === 'opaqueredirect' ? 'redirect' : res.ok ? res.text() : ''),
      () => '',
    );
    if (html && !html.includes('data-waking')) {
      location.reload();
      return;
    }
    if (Date.now() - since > 90000) {
      document.getElementById('wakingText').textContent = 'Máy chủ mở lâu hơn thường lệ. Trang vẫn đang thử, bạn cũng có thể quay lại sau vài phút.';
    }
    setTimeout(check, 3000);
  };
  setTimeout(check, 3000);
}

const form = document.querySelector('[data-testid="home-search-form"]');
if (form) {
  form.addEventListener('submit', (event) => {
    const input = form.querySelector('input');
    if (!input || !input.value.trim()) event.preventDefault();
  });
}

document.querySelectorAll('[data-rail]').forEach((rail) => {
  const next = rail.querySelector('.rail-next');
  const scroller = rail.querySelector('.scroller');
  if (!next || !scroller) return;
  next.addEventListener('click', () => {
    scroller.scrollBy({ left: Math.max(240, scroller.clientWidth * 0.8), behavior: 'smooth' });
  });
  // Nút chỉ hiện khi còn truyện nằm ngoài màn hình.
  const update = () => {
    next.hidden = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4;
  };
  scroller.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(scroller);
});

const reading = QinAuth.readingList();
const chapterHref = (item) => `/truyen/${encodeURIComponent(item.slug)}/chuong/${encodeURIComponent(item.number)}`;

const dockMiddle = document.getElementById('dockMiddle');
if (dockMiddle && reading.length) {
  dockMiddle.href = chapterHref(reading[0]);
  dockMiddle.textContent = 'Đọc tiếp';
  dockMiddle.dataset.testid = 'dock-continue';
}

function setupChapterList() {
  const section = document.getElementById('chapterSection');
  if (!section) return;
  const { slug } = section.dataset;
  const list = document.getElementById('chapterList');
  const ranges = document.getElementById('chapterRanges');
  const query = document.getElementById('chapterQuery');
  const status = document.getElementById('chapterStatus');
  const reverse = document.getElementById('chapterReverse');
  const more = document.getElementById('chapterMore');
  const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

  let rows = [...list.children].map((element) => ({
    element,
    link: element.querySelector('a'),
    number: element.dataset.number,
    name: plain(element.querySelector('.chapter-name').textContent),
  }));
  const size = rows.length > 1000 ? 100 : Number(section.dataset.range);
  const paged = rows.length > size;

  const saved = reading.find((item) => item.slug === slug);
  const current = saved && rows.find((row) => row.number === String(saved.number));
  if (current) {
    current.link.setAttribute('aria-current', 'true');
    current.element.querySelector('.chapter-note').textContent = 'Đang đọc';
    const main = document.getElementById('readMain');
    const second = document.getElementById('readSecond');
    if (second && current !== rows[0]) {
      second.href = main.href;
      second.textContent = 'Đọc từ đầu';
    }
    main.href = current.link.href;
    main.textContent = 'Đọc tiếp chương ' + current.number;
  }

  let range = current ? Math.floor(rows.indexOf(current) / size) : 0;
  const label = (index) => {
    const part = rows.slice(index * size, (index + 1) * size);
    return part.length > 1 ? part[0].number + '–' + part[part.length - 1].number : part[0].number;
  };

  function matches() {
    const text = plain(query.value).replace(/^chuong\s+/, '');
    if (!text) return null;
    return rows.filter((row) => (/^\d+$/.test(text) ? row.number.startsWith(String(Number(text))) : row.name.includes(text)));
  }

  function render() {
    const found = matches();
    const shown = new Set(found || rows.slice(range * size, (range + 1) * size));
    rows.forEach((row) => {
      row.element.hidden = !shown.has(row);
    });
    status.textContent = !found
      ? ''
      : found.length
        ? 'Tìm thấy ' + found.length + ' chương.'
        : 'Không có chương nào khớp “' + query.value.trim() + '”.';
    ranges.hidden = !paged || !!found;
    const next = !found && (range + 1) * size < rows.length;
    more.hidden = !next;
    if (next) more.textContent = 'Xem tiếp chương ' + label(range + 1);
    [...ranges.children].forEach((button, index) => button.setAttribute('aria-pressed', String(index === range)));
  }

  function drawRanges() {
    if (!paged) return;
    ranges.replaceChildren(
      ...Array.from({ length: Math.ceil(rows.length / size) }, (_, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label(index);
        button.addEventListener('click', () => {
          range = index;
          render();
          revealRange();
        });
        return button;
      }),
    );
  }

  /** Kéo thanh nhóm tới nhóm đang chọn, không làm cả trang cuộn theo. */
  function revealRange() {
    const button = ranges.children[range];
    if (button) ranges.scrollLeft = button.offsetLeft - ranges.offsetLeft - (ranges.clientWidth - button.offsetWidth) / 2;
  }

  reverse.addEventListener('click', () => {
    rows = rows.reverse();
    list.append(...rows.map((row) => row.element));
    reverse.setAttribute('aria-pressed', String(reverse.getAttribute('aria-pressed') !== 'true'));
    range = 0;
    drawRanges();
    render();
    revealRange();
  });
  more.addEventListener('click', () => {
    range += 1;
    render();
    revealRange();
    section.scrollIntoView();
    list.querySelector('li:not([hidden]) a').focus({ preventScroll: true });
  });
  query.addEventListener('input', render);
  document.getElementById('chapterFind').addEventListener('submit', (event) => {
    event.preventDefault();
    const found = matches() || [];
    const text = plain(query.value).replace(/^chuong\s+/, '');
    const target = found.find((row) => row.number === String(Number(text))) || (found.length === 1 ? found[0] : null);
    if (target) location.href = target.link.href;
  });

  document.getElementById('chapterFind').hidden = !paged;
  reverse.hidden = rows.length < 10;
  drawRanges();
  render();
  revealRange();
}
setupChapterList();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

(async () => {
  const slot = document.getElementById('continueSlot');
  if (!slot || !reading.length) return;
  // Truyện đã xóa, đã ẩn hoặc chương không còn công khai thì không hiện.
  const stories = await Promise.all(
    reading.map((item) => QinAuth.api('/stories/' + encodeURIComponent(item.slug)).catch(() => null)),
  );
  const cards = reading
    .map((item, index) => {
      const story = stories[index];
      if (!story || !story.publishedChapters.some((chapter) => chapter.number === item.number)) return '';
      return `<a class="continue" href="${chapterHref(item)}" data-testid="home-continue-${escapeHtml(item.slug)}">
        <img src="${escapeHtml(story.coverUrl || '')}" alt="" width="56" height="84" />
        <span><strong data-testid="story-card-title">${escapeHtml(story.title)}</strong><em>Đang đọc chương ${escapeHtml(item.number)}</em></span>
      </a>`;
    })
    .join('');
  if (!cards) return;
  slot.innerHTML = `<h2>Đọc tiếp</h2><div class="continue-list">${cards}</div>`;
  slot.dataset.testid = 'home-continue';
  slot.hidden = false;
})();

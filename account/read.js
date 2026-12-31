/** Trang đọc chương. */
(function () {
  const $ = (id) => document.getElementById(id);
  const { settings, SIZES, change } = ReadSettings;
  const parts = location.pathname.split('/').filter(Boolean);
  const slug = decodeURIComponent(parts[1] || '');
  const number = decodeURIComponent(parts[3] || '');
  const storyUrl = '/truyen/' + encodeURIComponent(slug);

  /** Đổi cỡ chữ mà vẫn đứng ở đúng đoạn đang đọc. */
  function keepPlace(work) {
    const top = $('bar').getBoundingClientRect().bottom;
    const block = [...$('body').children].find((element) => element.getBoundingClientRect().bottom > top);
    const before = block && block.getBoundingClientRect().top;
    work();
    if (block && window.scrollY > 0) window.scrollBy(0, block.getBoundingClientRect().top - before);
  }

  function drawSettings() {
    const index = SIZES.indexOf(settings.size);
    $('sizeNow').textContent = settings.size;
    $('smaller').disabled = index === 0;
    $('bigger').disabled = index === SIZES.length - 1;
    document.querySelectorAll('[data-set-theme]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.setTheme === settings.theme));
    });
  }
  function step(by) {
    keepPlace(() => change({ size: SIZES[SIZES.indexOf(settings.size) + by] }));
    drawSettings();
  }
  $('smaller').addEventListener('click', () => step(-1));
  $('bigger').addEventListener('click', () => step(1));
  document.querySelectorAll('[data-set-theme]').forEach((button) =>
    button.addEventListener('click', () => {
      change({ theme: button.dataset.setTheme });
      drawSettings();
    }),
  );
  function toggleSettings(open) {
    $('settings').hidden = !open;
    $('settingsButton').setAttribute('aria-expanded', String(open));
  }
  $('settingsButton').addEventListener('click', () => toggleSettings($('settings').hidden));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || $('settings').hidden) return;
    toggleSettings(false);
    $('settingsButton').focus();
  });
  drawSettings();

  // Kéo xuống thì thanh trên ẩn đi cho rộng chỗ đọc, kéo lên thì hiện lại.
  let lastY = 0;
  window.addEventListener(
    'scroll',
    () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) < 8) return;
      $('bar').classList.toggle('bar-away', y > lastY && y > 120 && $('settings').hidden);
      lastY = y;
    },
    { passive: true },
  );

  function link(id, target) {
    $(id).hidden = !target;
    if (target) $(id).href = storyUrl + '/chuong/' + encodeURIComponent(target.number);
  }

  /** Lấy chương; máy chủ đang thức dậy hoặc mất mạng thì chờ rồi hỏi lại, không báo lỗi. */
  async function fetchChapter() {
    const path = '/stories/' + encodeURIComponent(slug) + '/chapters/' + encodeURIComponent(number);
    const since = Date.now();
    for (;;) {
      try {
        return await QinAuth.api(path);
      } catch (error) {
        if (error.status && error.status < 500 && error.status !== 429) throw error;
      }
      $('chapterTitle').textContent = 'Đang mở chương…';
      $('waking').textContent =
        Date.now() - since > 90000
          ? 'Chương mở lâu hơn thường lệ. Trang vẫn đang thử, bạn kiểm tra lại mạng giúp nhé.'
          : 'Kệ truyện đang khởi động, cần khoảng một phút. Chương sẽ tự hiện khi xong.';
      $('waking').hidden = false;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }

  $('back').href = $('list').href = storyUrl;
  (async () => {
    try {
      const chapter = await fetchChapter();
      const own = ownChapterTitle(chapter);
      const heading = 'Chương ' + chapter.number + (own ? ': ' + own : '');
      QinAuth.saveReading(slug, chapter.number);
      document.title = heading + (chapter.storyTitle ? ' · ' + chapter.storyTitle : '') + ' — QinComic';
      if (chapter.storyTitle) $('storyTitle').textContent = chapter.storyTitle;
      $('chapterTitle').textContent = heading;
      $('body').innerHTML = chapter.contentHtml || '<p>Chương chưa có nội dung.</p>';
      link('prev', chapter.prev);
      link('next', chapter.next);
      $('lastNote').hidden = !!chapter.next;
    } catch (error) {
      $('chapterTitle').textContent = 'Không mở được chương';
      $('error').textContent = (error.problem && error.problem.detail) || error.message || 'Hãy thử tải lại trang.';
      $('error').hidden = false;
      $('report').hidden = true;
    }
    $('waking').hidden = true;
    $('chapterNav').hidden = false;
  })();
})();

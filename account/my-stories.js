/** Trang Truyện đã tạo: mở, thêm chương, xóa và khôi phục truyện. */
(function () {
  const { STATUS, esc, count, detail, plain, visibilityChip, confirm } = Owner;
  const $ = (id) => document.getElementById(id);
  const RESTORE_DAYS = 30;
  const FIND_FROM = 6;
  const DAY = 24 * 60 * 60 * 1000;

  let stories = [];
  /** Truyện vừa xóa và chế độ hiển thị của nó, để Hoàn tác trả về đúng như cũ. */
  let undone = null;

  const cover = (story, width) =>
    `<img class="story-cover" src="${esc(story.coverUrl || '/assets/brand/qincomic-logo.png?v=2')}" alt="" width="${width}" height="${width * 1.5}" loading="lazy" />`;

  function liveRow(story) {
    const slug = encodeURIComponent(story.slug);
    const readable = ['public', 'unlisted'].includes(story.visibility) && story.chapterCount > 0;
    const facts = [
      story.genreName,
      count(story.chapterCount) + ' chương',
      story.draftChapterCount ? count(story.draftChapterCount) + ' chương nháp' : '',
      STATUS[story.status] || story.status,
    ];
    return `<li class="story" data-testid="my-story-row">
      ${cover(story, 64)}
      <div>
        <h2><a href="/sang-tac/${slug}">${esc(story.title)}</a></h2>
        <p class="story-facts">${visibilityChip(story.visibility)} <span>${facts.filter(Boolean).map(esc).join(' · ')}</span></p>
      </div>
      <div class="story-actions">
        <a class="btn btn-ghost" href="/sang-tac/${slug}" data-testid="story-edit">Sửa</a>
        <a class="btn btn-ghost" href="/sang-tac/${slug}/nhap" data-testid="story-add-chapters">Thêm chương</a>
        ${readable ? `<a class="btn btn-ghost" href="/truyen/${slug}">Xem</a>` : ''}
        <button type="button" class="btn btn-quiet" data-delete="${esc(story.slug)}" aria-label="Xóa truyện ${esc(story.title)}" data-testid="story-delete">Xóa</button>
      </div>
    </li>`;
  }

  function deletedRow(story) {
    const left = Math.max(1, RESTORE_DAYS - Math.floor((Date.now() - new Date(story.deletedAt)) / DAY));
    return `<li class="story story-deleted" data-testid="my-story-row">
      ${cover(story, 40)}
      <div>
        <h2>${esc(story.title)}</h2>
        <p class="story-facts">Còn ${left} ngày để khôi phục</p>
      </div>
      <button type="button" class="btn btn-ghost" data-restore="${esc(story.slug)}" aria-label="Khôi phục truyện ${esc(story.title)}" data-testid="story-restore">Khôi phục</button>
    </li>`;
  }

  function render() {
    const live = stories.filter((story) => !story.deletedAt);
    const deleted = stories.filter((story) => story.deletedAt);
    const text = plain($('find').value);
    const shown = live.filter((story) => plain(story.title).includes(text));
    const open = live.filter((story) => story.visibility === 'public').length;
    $('summary').textContent = live.length ? count(live.length) + ' truyện, ' + count(open) + ' đang công khai' : '';
    $('findBox').hidden = live.length < FIND_FROM;
    $('live').innerHTML = shown.map(liveRow).join('');
    $('live').hidden = !shown.length;
    $('none').hidden = !live.length || shown.length > 0;
    $('empty').hidden = live.length > 0;
    $('deletedBox').hidden = !deleted.length;
    $('deletedTitle').textContent = 'Đã xóa (' + deleted.length + ')';
    $('deleted').innerHTML = deleted.map(deletedRow).join('');
  }

  function show(text, tone, undo) {
    $('message').className = 'alert with-action alert-' + tone;
    $('messageText').textContent = text;
    undone = undo || null;
    $('undo').hidden = !undone;
    $('message').hidden = false;
    $('message').scrollIntoView({ block: 'nearest' });
  }

  async function load() {
    const items = [];
    for (let page = 1; ; page += 1) {
      const data = await QinAuth.api('/stories/mine?pageSize=50&page=' + page);
      items.push(...data.items);
      if (!data.items.length || items.length >= data.total) break;
    }
    stories = items;
    render();
  }

  /** Gọi API rồi vẽ lại danh sách; lỗi thì báo và để nguyên. */
  async function change(button, work, done) {
    button.disabled = true;
    try {
      await QinAuth.ensureCsrf();
      await work();
      await load();
      done();
    } catch (error) {
      show(detail(error), 'error');
    } finally {
      button.disabled = false;
    }
  }

  /** API khôi phục luôn để riêng tư; Hoàn tác ngay sau khi xóa thì mở lại chế độ cũ. */
  function restore(button, { slug, title, visibility = 'private' }) {
    const path = '/stories/' + encodeURIComponent(slug);
    return change(
      button,
      async () => {
        const { version } = await QinAuth.api(path + '/restore', { method: 'POST' });
        if (visibility === 'private') return;
        await QinAuth.api(path, { method: 'PATCH', headers: { 'If-Match': String(version) }, json: { visibility, version } });
      },
      () => show('Đã khôi phục “' + title + '”.' + (visibility === 'private' ? ' Truyện đang riêng tư, bấm Sửa để đưa ra công khai.' : ''), 'success'),
    );
  }

  $('live').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-delete]');
    if (!button) return;
    const story = stories.find((item) => item.slug === button.dataset.delete);
    const agreed = await confirm({
      title: 'Xóa “' + story.title + '”?',
      text: 'Người đọc sẽ không thấy truyện này nữa. Bạn có 30 ngày để khôi phục.',
      action: 'Xóa truyện',
      danger: true,
    });
    if (!agreed) return;
    await change(
      button,
      () => QinAuth.api('/stories/' + encodeURIComponent(story.slug), { method: 'DELETE' }),
      () => show('Đã xóa “' + story.title + '”.', 'success', { slug: story.slug, title: story.title, visibility: story.visibility }),
    );
  });
  $('deleted').addEventListener('click', (event) => {
    const button = event.target.closest('[data-restore]');
    if (!button) return;
    const story = stories.find((item) => item.slug === button.dataset.restore);
    restore(button, { slug: story.slug, title: story.title });
  });
  $('undo').addEventListener('click', () => restore($('undo'), undone));
  $('find').addEventListener('input', render);

  (async () => {
    try {
      if (!QinAuth.canPublish(await QinAuth.fetchMe())) throw new Error('Chưa mở được phiên đăng truyện. Đăng nhập lại ở trang quản trị rồi thử lại.');
      await load();
    } catch (error) {
      $('summary').textContent = '';
      show(detail(error), 'error');
    }
  })();
})();

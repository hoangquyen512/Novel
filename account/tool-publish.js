/** Bước 3 ở trang Đổi ver: gửi thẳng các chương đã đổi tên lên trang, không cần tạo file. */
(function (global) {
  const { esc, count, detail } = Owner;
  const $ = (id) => document.getElementById(id);
  let ready = false;
  let loading = null;
  let filled = '';
  let titleHint = '';
  /** Truyện đang chờ đăng: { story, version, getChapters, lock }. Rỗng khi chưa đổi ver hoặc tên vừa sửa. */
  let draft = null;
  /** Lần đăng chưa có câu trả lời: gửi lại cùng mã thì truyện không bị đăng hai lần. */
  let pending = null;

  function showNote(message) {
    $('publishNote').textContent = message;
    $('publishNote').hidden = !message;
  }

  function showError(message, field) {
    $('alertPublish').textContent = message;
    $('alertPublish').className = message ? 'alert error' : 'alert';
    if (field) field.focus();
  }

  function updateButton() {
    $('publishFields').hidden = !ready;
    $('btnPublish').hidden = !ready;
    $('btnPublish').disabled = !draft;
    $('btnPublish').textContent = pending ? 'Đăng lại' : draft && draft.story.publishedSlug ? 'Cập nhật truyện' : 'Đăng truyện';
  }

  /** Nối với phần đăng truyện. Chưa nối được thì vẫn đổi ver và tải HTML như thường. */
  function connect() {
    if (ready) return Promise.resolve();
    loading ||= (async () => {
      try {
        if (!QinAuth.canPublish(await QinAuth.fetchMe())) throw new Error('Chưa mở được phiên đăng truyện. Đăng xuất rồi đăng nhập lại ở trang Quản trị.');
        const genres = await QinAuth.api('/genres');
        $('publishGenre').append(...genres.items.map((genre) => new Option(genre.name, genre.id)));
        ready = true;
        showNote('');
      } catch (error) {
        showNote('Chưa nối được với phần đăng truyện: ' + detail(error) + ' Bạn vẫn tải file HTML được. Mở lại bước này để thử lại.');
      }
      updateButton();
      loading = null;
    })();
    return loading;
  }

  /** Bắt đầu với truyện khác: xóa thông tin của truyện trước. */
  function reset() {
    draft = null;
    pending = null;
    filled = '';
    for (const id of ['publishTitle', 'publishGenre', 'publishSummary']) $(id).value = '';
    $('publishStatus').value = 'ongoing';
    cover.clear();
    $('publishResult').replaceChildren();
    showError('');
    updateButton();
  }

  /** Tên truyện còn chứa tên gốc thì gợi ý tên đã đổi, không tự sửa. */
  function updateTitleHint() {
    const show = Boolean(draft && titleHint && $('publishTitle').value.trim() === draft.story.title.trim());
    $('publishTitleHint').hidden = !show;
    if (show) $('btnUseTitle').textContent = 'Dùng “' + titleHint + '”';
  }

  /** Đặt nội dung chờ đăng. Tên truyện chỉ được điền sẵn khi chủ trang chưa tự sửa. */
  function setDraft(next, renamedTitle) {
    draft = next;
    if (draft && $('publishTitle').value === filled) {
      filled = draft.story.title.slice(0, 100);
      $('publishTitle').value = filled;
    }
    titleHint = draft && renamedTitle !== draft.story.title ? renamedTitle.slice(0, 100) : '';
    updateTitleHint();
    updateButton();
  }

  /** Trả về [lời nhắc, ô cần sửa] khi còn thiếu thông tin. */
  function problem() {
    if ($('publishTitle').value.trim().length < 3) return ['Tên truyện cần ít nhất 3 ký tự.', $('publishTitle')];
    if (!$('publishGenre').value) return ['Chọn thể loại để đăng truyện.', $('publishGenre')];
    return null;
  }

  async function pack(chapters) {
    const json = new Blob([JSON.stringify(chapters)], { type: 'application/json' });
    if (!global.CompressionStream) return json;
    return new Response(json.stream().pipeThrough(new CompressionStream('gzip'))).blob();
  }

  const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

  /** `slug`: truyện đã đăng từ lần trước, để thay nội dung thay vì tạo truyện thứ hai. */
  async function send() {
    const image = $('publishCover').files[0];
    const meta = JSON.stringify({
      title: $('publishTitle').value.trim(),
      summary: $('publishSummary').value.trim(),
      primaryGenreId: $('publishGenre').value,
      status: $('publishStatus').value,
      slug: draft.story.publishedSlug || undefined,
    });
    const content = [draft.version, meta, image && [image.name, image.size, image.lastModified]].join('|');
    if (!pending || pending.content !== content) pending = { content, key: newKey() };
    const body = new FormData();
    body.set('meta', meta);
    body.set('content', await pack(draft.getChapters()), 'chuong.json');
    if (image) body.set('cover', image);
    await QinAuth.ensureCsrf();
    return QinAuth.api('/publishing/text', { method: 'POST', body, headers: { 'Idempotency-Key': pending.key } });
  }

  /** Những điều cần biết sau khi đăng, mỗi dòng một ý. */
  function notes(result) {
    const lines = [count(result.published) + ' chương đang công khai.'];
    if (result.leftAsDraft) lines.push(count(result.leftAsDraft) + ' chương dưới 50 ký tự được lưu nháp.');
    if (result.joined.length) {
      const names = result.joined.slice(0, 5).map((name) => '“' + name + '”').join(', ');
      lines.push('Gộp vào chương bên cạnh vì không có số chương riêng: ' + names + (result.joined.length > 5 ? '…' : '') + '.');
    }
    if (result.renumbered) lines.push('Số chương trong truyện bị lặp hoặc đảo nên đã đánh số lại từ 1.');
    return lines;
  }

  function draw(type, title, lines, links = '') {
    $('publishResult').innerHTML = `<div class="alert ${type}"><strong>${esc(title)}</strong>${lines.map((line) => `<div>${esc(line)}</div>`).join('')}</div>${links}`;
    $('publishResult').focus();
    $('publishResult').scrollIntoView({ block: 'nearest' });
  }

  async function publish() {
    const missing = problem();
    if (missing) return showError(...missing);
    showError('');
    const { story, lock } = draft;
    const updating = Boolean(story.publishedSlug);
    lock(true);
    $('btnPublish').textContent = 'Đang đăng… Đừng đóng trang';
    $('publishResult').innerHTML = '<div class="status" role="status">Đang gửi các chương lên trang. Truyện dài có thể mất khoảng một phút.</div>';
    try {
      const result = await send();
      pending = null;
      story.publishedSlug = result.slug;
      const slug = encodeURIComponent(result.slug);
      draw('success', `${updating ? 'Đã cập nhật' : 'Đã đăng'} “${result.title}”`, notes(result), `<div class="row publish-actions">
        <a class="btn btn-primary" href="/truyen/${slug}" data-testid="tool-publish-read">Xem truyện</a>
        <a class="btn btn-ghost" href="/sang-tac/${slug}" data-testid="tool-publish-edit">Bìa và chương</a>
      </div>`);
    } catch (error) {
      // Truyện đăng lần trước đã bị xóa: lần bấm sau đăng thành truyện mới.
      const gone = updating && error.status === 404;
      if (gone) delete story.publishedSlug;
      // Máy chủ từ chối thì chưa có gì được đăng; mất kết nối thì có thể đã đăng xong.
      const unsure = !error.status || error.status >= 500;
      if (!unsure) pending = null;
      draw('error', 'Chưa đăng được', [
        gone ? 'Truyện đăng lần trước không còn nữa. Bấm Đăng truyện để đăng thành truyện mới.' : detail(error),
        ...(unsure ? ['Bấm Đăng lại để thử tiếp, truyện không bị đăng hai lần.'] : []),
      ]);
    } finally {
      lock(false);
      updateButton();
    }
    return undefined;
  }

  const cover = Owner.setupCover({ input: $('publishCover'), preview: $('publishCoverPreview'), label: $('publishCoverLabel'), onError: showError });
  $('btnPublish').addEventListener('click', publish);
  $('publishTitle').addEventListener('input', updateTitleHint);
  $('btnUseTitle').addEventListener('click', () => {
    $('publishTitle').value = titleHint;
    updateTitleHint();
    $('publishTitle').focus();
  });
  updateButton();

  global.ToolPublish = { connect, reset, setDraft };
})(window);

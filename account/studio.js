/** Trang Bìa và chương: đổi thể loại, bìa, thêm chương, công khai và xóa một truyện. */
(function () {
  const { STATUS, esc, count, detail, plain, visibilityChip, confirm } = Owner;
  const $ = (id) => document.getElementById(id);
  const CHAPTER_STATUS = { draft: ['Nháp', 'warn'], hidden: ['Đang ẩn', 'muted'] };
  const FIND_FROM = 20;

  const slug = decodeURIComponent(location.pathname.replace(/\/+$/, '').split('/').pop() || '');
  const storyPath = '/stories/' + encodeURIComponent(slug);
  let story = null;
  let chapters = [];

  function showError(message) {
    $('error').textContent = message;
    $('error').hidden = !message;
    if (!message) return;
    $('ok').hidden = true;
    $('error').scrollIntoView({ block: 'center' });
  }
  function showOk(message) {
    $('ok').textContent = message;
    $('ok').hidden = false;
    $('error').hidden = true;
    $('ok').scrollIntoView({ block: 'nearest' });
  }

  /** Lưu thay đổi của truyện, gửi kèm phiên bản để không ghi đè lên lần sửa khác. */
  async function patchStory(json) {
    await QinAuth.ensureCsrf();
    story = await QinAuth.api(storyPath, {
      method: 'PATCH',
      headers: { 'If-Match': String(story.version) },
      json: { ...json, version: story.version },
    });
  }

  function renderStory() {
    document.title = story.title + ' — QinComic';
    $('title').textContent = story.title;
    const facts = [count(chapters.length || story.totalChapterCount) + ' chương', STATUS[story.status] || story.status];
    $('meta').innerHTML = visibilityChip(story.visibility) + ' <span>' + facts.map(esc).join(' · ') + '</span>';
    if (story.coverUrl) $('coverNow').src = story.coverHeaderUrl || story.coverUrl;

    const published = chapters.filter((chapter) => chapter.status === 'published').length;
    const isPublic = story.visibility === 'public';
    $('readLink').href = '/truyen/' + encodeURIComponent(slug);
    $('readLink').hidden = !published || !['public', 'unlisted'].includes(story.visibility);
    $('publishBox').hidden = isPublic;
    $('deleteStory').disabled = false;
    $('publish').disabled = !published;
    $('publishHint').textContent = published
      ? 'Bấm nút bên cạnh để truyện hiện trên trang chủ.'
      : chapters.length
        ? 'Các chương đều đang là bản nháp. Cần ít nhất một chương đã đăng.'
        : 'Cần ít nhất một chương đã đăng. Thêm chương từ Word hoặc viết ở bên dưới.';
  }

  function chapterRow(chapter) {
    const [label, tone] = CHAPTER_STATUS[chapter.status] || [];
    const number = 'Chương ' + esc(chapter.number);
    const canRead = chapter.status === 'published';
    return `<li>
      ${canRead ? `<a href="/truyen/${encodeURIComponent(slug)}/chuong/${encodeURIComponent(chapter.number)}">${number}</a>` : `<strong>${number}</strong>`}
      <span>${esc(ownChapterTitle(chapter))}</span>
      ${label ? `<span class="chip" data-tone="${tone}">${label}</span>` : `<small>${count(chapter.wordCount)} từ</small>`}
    </li>`;
  }

  function renderChapters() {
    const text = plain($('find').value).replace(/^chuong\s+/, '');
    const shown = !text
      ? chapters
      : chapters.filter((chapter) =>
          /^\d+$/.test(text) ? String(chapter.number).startsWith(String(Number(text))) : plain(ownChapterTitle(chapter)).includes(text),
        );
    $('chaptersTitle').textContent = chapters.length ? 'Chương (' + count(chapters.length) + ')' : 'Chương';
    $('findBox').hidden = chapters.length < FIND_FROM;
    $('chapters').innerHTML = shown.map(chapterRow).join('');
    $('chapters').hidden = !shown.length;
    $('chaptersNote').hidden = shown.length > 0;
    $('chaptersNote').textContent = chapters.length ? 'Không có chương nào khớp.' : 'Truyện chưa có chương nào.';
  }

  async function load() {
    const [detailOf, genres, list] = await Promise.all([
      QinAuth.api(storyPath),
      QinAuth.api('/genres'),
      QinAuth.api(storyPath + '/chapters'),
    ]);
    story = detailOf;
    chapters = (list.items || []).filter((chapter) => !chapter.deletedAt);
    $('genre').replaceChildren(...genres.items.map((item) => new Option(item.name, item.id)));
    $('genre').value = story.primaryGenreId;
    $('genre').disabled = false;
    renderStory();
    renderChapters();
  }

  $('importLink').href = '/sang-tac/' + encodeURIComponent(slug) + '/nhap';
  $('find').addEventListener('input', renderChapters);

  $('genre').addEventListener('change', async () => {
    $('genre').disabled = true;
    try {
      await patchStory({ primaryGenreId: $('genre').value });
      showOk('Đã đổi thể loại thành ' + story.genreName + '.');
    } catch (error) {
      $('genre').value = story.primaryGenreId;
      showError(detail(error));
    } finally {
      $('genre').disabled = false;
    }
  });

  $('publish').addEventListener('click', async () => {
    const agreed = await confirm({
      title: 'Đưa “' + story.title + '” ra công khai?',
      text: 'Truyện sẽ hiện trên trang chủ và ai cũng đọc được.',
      action: 'Công khai',
    });
    if (!agreed) return;
    $('publish').disabled = true;
    try {
      if (story.status === 'draft') await patchStory({ status: 'ongoing' });
      await patchStory({ visibility: 'public' });
      await load();
      showOk('Truyện đã công khai.');
    } catch (error) {
      showError(detail(error));
      $('publish').disabled = false;
    }
  });

  $('deleteStory').addEventListener('click', async () => {
    if (!story) return;
    const agreed = await confirm({
      title: 'Xóa “' + story.title + '”?',
      text: 'Người đọc sẽ không thấy truyện này nữa. Bạn có 30 ngày để khôi phục ở trang Truyện đã tạo.',
      action: 'Xóa truyện',
      danger: true,
    });
    if (!agreed) return;
    $('deleteStory').disabled = true;
    try {
      await QinAuth.ensureCsrf();
      await QinAuth.api(storyPath, { method: 'DELETE' });
      location.href = '/truyen-cua-toi';
    } catch (error) {
      showError(detail(error));
      $('deleteStory').disabled = false;
    }
  });

  $('chapterForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = event.target.querySelector('[type="submit"]');
    const paragraphs = $('chapterBody').value.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    submit.disabled = true;
    try {
      await QinAuth.ensureCsrf();
      const created = await QinAuth.api(storyPath + '/chapters', {
        method: 'POST',
        json: {
          title: $('chapterTitle').value,
          contentJson: { type: 'doc', content: paragraphs.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) },
        },
      });
      await QinAuth.api('/chapters/' + created.id + '/status', {
        method: 'PATCH',
        headers: { 'If-Match': String(created.version) },
        json: { status: 'published', version: created.version },
      });
      event.target.reset();
      await load();
      showOk('Đã đăng chương ' + created.number + '.');
    } catch (error) {
      showError(detail(error));
    } finally {
      submit.disabled = false;
    }
  });

  /* Căn ảnh bìa trong khung 2:3 */
  const image = $('cropImg');
  const stage = $('cropStage');
  const crop = { url: '', base: 1, zoom: 1, x: 0, y: 0, drag: null };

  function placeCrop() {
    const box = stage.getBoundingClientRect();
    const width = image.naturalWidth * crop.base * crop.zoom;
    const height = image.naturalHeight * crop.base * crop.zoom;
    crop.x = Math.min(0, Math.max(box.width - width, crop.x));
    crop.y = Math.min(0, Math.max(box.height - height, crop.y));
    image.style.width = width + 'px';
    image.style.height = height + 'px';
    image.style.transform = 'translate(' + crop.x + 'px,' + crop.y + 'px)';
  }
  image.addEventListener('load', () => {
    const box = stage.getBoundingClientRect();
    crop.base = Math.max(box.width / image.naturalWidth, box.height / image.naturalHeight);
    crop.x = (box.width - image.naturalWidth * crop.base) / 2;
    crop.y = (box.height - image.naturalHeight * crop.base) / 2;
    placeCrop();
  });
  image.addEventListener('error', () => {
    if (!crop.url) return;
    $('cropDialog').close();
    showError('Không mở được ảnh này. Hãy chọn ảnh JPEG, PNG hoặc WebP.');
  });
  $('cover').addEventListener('change', () => {
    const file = $('cover').files[0];
    if (!file) return;
    showError('');
    crop.zoom = 1;
    $('cropZoom').value = '1';
    $('cropDialog').showModal();
    crop.url = URL.createObjectURL(file);
    image.src = crop.url;
  });
  $('cropDialog').addEventListener('close', () => {
    URL.revokeObjectURL(crop.url);
    crop.url = '';
    image.removeAttribute('src');
    $('cover').value = '';
  });
  $('cropCancel').addEventListener('click', () => $('cropDialog').close());
  $('cropZoom').addEventListener('input', () => {
    const box = stage.getBoundingClientRect();
    const zoom = Number($('cropZoom').value);
    // Giữ nguyên điểm ở giữa khung khi phóng to, thu nhỏ.
    crop.x = box.width / 2 - ((box.width / 2 - crop.x) * zoom) / crop.zoom;
    crop.y = box.height / 2 - ((box.height / 2 - crop.y) * zoom) / crop.zoom;
    crop.zoom = zoom;
    placeCrop();
  });
  stage.addEventListener('pointerdown', (event) => {
    crop.drag = { id: event.pointerId, x: event.clientX - crop.x, y: event.clientY - crop.y };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    if (!crop.drag || crop.drag.id !== event.pointerId) return;
    crop.x = event.clientX - crop.drag.x;
    crop.y = event.clientY - crop.drag.y;
    placeCrop();
  });
  ['pointerup', 'pointercancel'].forEach((name) => stage.addEventListener(name, () => (crop.drag = null)));

  $('cropSave').addEventListener('click', async () => {
    const box = stage.getBoundingClientRect();
    const scale = crop.base * crop.zoom;
    const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 900 });
    canvas.getContext('2d').drawImage(image, -crop.x / scale, -crop.y / scale, box.width / scale, box.height / scale, 0, 0, 600, 900);
    $('cropSave').disabled = true;
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Không xuất được ảnh bìa.');
      const body = new FormData();
      body.set('cover', new File([blob], 'cover.jpg', { type: 'image/jpeg' }));
      await QinAuth.ensureCsrf();
      await QinAuth.api(storyPath + '/cover', { method: 'POST', body });
      $('cropDialog').close();
      await load();
      showOk('Đã lưu ảnh bìa.');
    } catch (error) {
      $('cropDialog').close();
      showError(detail(error));
    } finally {
      $('cropSave').disabled = false;
    }
  });

  (async () => {
    try {
      if (!QinAuth.canPublish(await QinAuth.fetchMe())) throw new Error('Chưa mở được phiên đăng truyện. Đăng nhập lại ở trang quản trị rồi thử lại.');
      await load();
    } catch (error) {
      $('title').textContent = 'Chưa mở được truyện';
      showError(detail(error));
    }
  })();
})();

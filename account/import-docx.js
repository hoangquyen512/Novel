/** Trang Thêm chương từ Word: tách file, xử lý chương trùng số, rồi thêm vào truyện đã có. */
(function () {
  const { count, detail } = Owner;
  const $ = (id) => document.getElementById(id);
  const POLL_MS = 1000;
  const POLL_RETRIES = 8;

  const slug = decodeURIComponent(location.pathname.split('/').slice(-2, -1)[0]);
  const storyPath = '/stories/' + encodeURIComponent(slug);
  const studioUrl = '/sang-tac/' + encodeURIComponent(slug);
  let existing = new Set();
  let job = null;
  let chapters = [];
  let busy = false;
  let run = 0;

  function showError(message, focusEl) {
    $('error').textContent = message;
    $('error').hidden = !message;
    if (message && focusEl) focusEl.focus();
  }
  function setStatus(text, tone) {
    $('splitStatus').hidden = !text;
    $('splitStatus').textContent = text;
    $('splitStatus').dataset.tone = tone || '';
  }

  const exists = (chapter) => chapter.number != null && existing.has(chapter.number);
  const isOpenClash = (chapter) => exists(chapter) && chapter.selected && chapter.resolution !== 'overwrite';
  const selected = () => chapters.filter((chapter) => chapter.selected);

  function resolve(chapter, resolution) {
    chapter.resolution = resolution;
    chapter.resolvedFor = chapter.number;
    chapter.selected = resolution === 'overwrite';
  }

  /** Dòng hỏi cách xử lý, chỉ hiện ở chương mà truyện đã có số đó. */
  function drawClash(chapter) {
    if (!exists(chapter)) {
      if (chapter.clash) chapter.clash.hidden = true;
      return;
    }
    if (!chapter.clash) {
      chapter.clash = document.createElement('div');
      chapter.clash.className = 'split-clash';
      chapter.clash.dataset.testid = 'chapter-conflict-actions';
      const text = document.createElement('span');
      const button = (label, resolution) => {
        const element = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-ghost', textContent: label });
        element.dataset.resolution = resolution;
        element.addEventListener('click', () => {
          resolve(chapter, resolution);
          refresh();
        });
        return element;
      };
      chapter.clash.append(text, button('Bỏ qua', 'skip'), button('Thay bản cũ', 'overwrite'));
      chapter.row.append(chapter.clash);
    }
    const [text, skip, overwrite] = chapter.clash.children;
    chapter.clash.hidden = false;
    text.textContent = 'Truyện đã có chương ' + chapter.number;
    skip.dataset.testid = 'skip-chapter-' + chapter.number;
    overwrite.dataset.testid = 'overwrite-chapter-' + chapter.number;
    skip.setAttribute('aria-pressed', String(!chapter.selected));
    overwrite.setAttribute('aria-pressed', String(chapter.selected && chapter.resolution === 'overwrite'));
  }

  function refresh() {
    const picked = selected();
    const state = SplitList.check(picked);
    const clashes = chapters.filter(exists);
    const open = chapters.filter(isOpenClash);
    const notes = [];
    if (state.duplicates.size) notes.push(['bad', 'Trong file có số chương bị trùng: ' + [...state.duplicates].slice(0, 12).join(', ') + '. Sửa số hoặc bỏ chọn.']);
    if (state.badNumber.length) notes.push(['bad', state.badNumber.length + ' chương chưa có số.']);
    if (state.badTitle.length) notes.push(['bad', state.badTitle.length + ' chương chưa có tên.']);
    for (const warning of job.warnings || []) {
      if (['DROPPED_FORMAT', 'NO_HEADING', 'PREAMBLE'].includes(warning.code)) notes.push(['warn', warning.message]);
    }
    SplitList.renderNotes($('notes'), notes);
    SplitList.mark(chapters, state);
    chapters.forEach(drawClash);
    SplitList.pickAllState($('pickAll'), picked.length, chapters.length);

    $('clashBar').hidden = !clashes.length;
    $('clashText').textContent = open.length
      ? count(open.length) + ' chương trong file trùng số với chương đã có. Bạn muốn làm gì?'
      : 'Đã chọn cách xử lý ' + count(clashes.length) + ' chương trùng số.';
    $('skipAll').setAttribute('aria-pressed', String(clashes.length > 0 && clashes.every((chapter) => !chapter.selected)));
    $('overwriteAll').setAttribute('aria-pressed', String(clashes.length > 0 && clashes.every((chapter) => chapter.selected && chapter.resolution === 'overwrite')));
    setStatus('Đã tách ' + count(chapters.length) + ' chương · chọn thêm ' + count(picked.length) + ' chương', 'ok');
    if (!busy) $('submit').textContent = picked.length ? 'Thêm ' + count(picked.length) + ' chương' : 'Thêm chương';
    return { ...state, open };
  }

  function onRowChange(chapter) {
    // Đổi số, hoặc chọn lại chương đã bỏ qua, thì phải hỏi lại cách xử lý trùng.
    if (chapter.resolution === 'skip' || chapter.resolvedFor !== chapter.number) chapter.resolution = 'create';
    refresh();
  }

  function review() {
    chapters = (job.chapters || []).map((chapter) => ({ ...chapter, selected: chapter.selected !== false, resolution: 'create' }));
    if (!chapters.length) {
      const reason = (job.warnings || []).map((warning) => warning.message).join(' ');
      setStatus(reason || 'Không thấy dòng nào dạng “Chương 1”, “Chương 2”… trong file.', 'bad');
      return;
    }
    $('chapters').replaceChildren(...chapters.map((chapter) => SplitList.buildRow(chapter, onRowChange, 'import-chapter')));
    $('chapters').scrollTop = 0;
    $('split').hidden = false;
    $('submitBar').hidden = false;
    refresh();
  }

  async function watch(id, current, misses = 0) {
    if (current !== run) return;
    try {
      const next = await QinAuth.api('/imports/' + id);
      if (current !== run) return;
      job = next;
    } catch (error) {
      if (misses < POLL_RETRIES) setTimeout(() => watch(id, current, misses + 1), POLL_MS);
      else setStatus(detail(error), 'bad');
      return;
    }
    if (job.status === 'processing') {
      setStatus('Đang tách chương… ' + Math.round((job.progress || 0) * 100) + '%');
      setTimeout(() => watch(id, current), POLL_MS);
    } else if (job.status === 'failed') setStatus(job.errorDetail || 'Không đọc được file.', 'bad');
    else review();
  }

  async function split(file) {
    if (busy || !file) return;
    const current = (run += 1);
    showError('');
    $('split').hidden = true;
    $('submitBar').hidden = true;
    $('dropName').textContent = file.name;
    $('dropHint').textContent = 'Bấm để chọn file khác.';
    const problem = SplitList.fileProblem(file);
    if (problem) {
      setStatus(problem.message, 'bad');
      Owner.linkElsewhere($('splitStatus'), problem);
      return;
    }
    setStatus('Đang tải file lên…');
    try {
      await QinAuth.ensureCsrf();
      const body = new FormData();
      body.set('file', file);
      const created = await QinAuth.api(storyPath + '/imports', { method: 'POST', body });
      watch(created.id, current);
    } catch (error) {
      if (current === run) setStatus(detail(error), 'bad');
    }
  }

  function firstProblem(state) {
    if (!selected().length) return ['Chưa chọn chương nào để thêm.', $('pickAll')];
    if (state.open.length) return [count(state.open.length) + ' chương trùng số chưa chọn cách xử lý.', $('skipAll')];
    const bad = chapters.find((chapter) => chapter.selected && (!chapter.number || state.duplicates.has(chapter.number)));
    if (bad) return ['Có chương trùng số hoặc chưa có số. Sửa ở danh sách chương.', bad.numberInput];
    if (state.badTitle.length) return ['Có chương chưa có tên.', state.badTitle[0].titleInput];
    return null;
  }

  function setBusy(value) {
    busy = value;
    $('form').querySelectorAll('input, button').forEach((element) => {
      element.disabled = value;
    });
    $('submit').setAttribute('aria-busy', String(value));
    if (value) $('submit').textContent = 'Đang thêm ' + count(selected().length) + ' chương… Đừng đóng trang.';
    else refresh();
  }

  $('form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !job) return;
    const problem = firstProblem(refresh());
    if (problem) {
      showError(...problem);
      return;
    }
    showError('');
    setBusy(true);
    try {
      await QinAuth.ensureCsrf();
      await QinAuth.api('/imports/' + job.id + '/preview', {
        method: 'PATCH',
        json: {
          chapters: chapters.map(({ key, number, title, selected: on, resolution }) => ({
            key,
            number,
            title: title.trim(),
            selected: on,
            resolution: on ? resolution : 'skip',
          })),
        },
      });
      const result = await QinAuth.api('/imports/' + job.id + '/confirm', { method: 'POST', headers: { 'Idempotency-Key': job.id } });
      busy = false;
      $('form').hidden = true;
      $('doneTitle').textContent = [
        result.created ? 'Đã thêm ' + count(result.created) + ' chương mới' : '',
        result.overwritten ? (result.created ? 'thay ' : 'Đã thay ') + count(result.overwritten) + ' chương cũ' : '',
      ].filter(Boolean).join(', ');
      $('doneText').textContent = result.leftAsDraft ? count(result.leftAsDraft) + ' chương dưới 50 ký tự được lưu nháp, người đọc chưa thấy.' : 'Người đọc thấy ngay nếu truyện đang công khai.';
      $('done').hidden = false;
      $('done').focus();
    } catch (error) {
      setBusy(false);
      showError(detail(error));
    }
  });

  $('pickAll').addEventListener('change', () => {
    chapters.forEach((chapter) => {
      chapter.selected = $('pickAll').checked;
      chapter.resolution = 'create';
    });
    refresh();
  });
  for (const [id, resolution] of [['skipAll', 'skip'], ['overwriteAll', 'overwrite']]) {
    $(id).addEventListener('click', () => {
      chapters.filter(exists).forEach((chapter) => resolve(chapter, resolution));
      showError('');
      refresh();
    });
  }
  SplitList.setupDrop($('drop'), $('file'), split);
  $('back').href = $('doneStudio').href = studioUrl;
  $('doneAgain').href = location.pathname;
  window.addEventListener('beforeunload', (event) => {
    if (busy) event.preventDefault();
  });

  (async () => {
    try {
      if (!QinAuth.canPublish(await QinAuth.fetchMe())) throw new Error('Chưa mở được phiên đăng truyện. Đăng nhập lại ở trang quản trị rồi thử lại.');
      const [story, list] = await Promise.all([QinAuth.api(storyPath), QinAuth.api(storyPath + '/chapters')]);
      existing = new Set(list.items.filter((chapter) => !chapter.deletedAt).map((chapter) => chapter.number));
      $('storyName').textContent = story.title + ' · đang có ' + count(existing.size) + ' chương';
      if (job) refresh();
    } catch (error) {
      setStatus(detail(error), 'bad');
      $('file').disabled = true;
    }
  })();
})();

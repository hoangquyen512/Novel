/** Trang Tạo truyện: file Word → tách chương → xem lại → đăng trong một lần gọi. */
(function () {
  const { count, detail } = Owner;
  const $ = (id) => document.getElementById(id);
  const MAX_COVER = 10 * 1024 * 1024;

  let file = null;
  let chapters = [];
  let dropped = '';
  let wholeFile = false;
  let busy = false;
  let splitRun = 0;
  let coverUrl = '';
  // Gửi lại cùng một mã thì máy chủ trả kết quả cũ, không tạo truyện thứ hai.
  const publishKey = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

  function showError(message, focusEl) {
    $('error').textContent = message;
    $('error').hidden = !message;
    if (!message) return;
    if (focusEl) focusEl.focus();
    else $('error').scrollIntoView({ block: 'center' });
  }

  function setStatus(text, tone) {
    $('splitStatus').hidden = !text;
    $('splitStatus').textContent = text;
    $('splitStatus').dataset.tone = tone || '';
  }

  const selected = () => chapters.filter((chapter) => chapter.selected);

  function refresh() {
    const picked = selected();
    const state = { ...SplitList.check(picked), short: picked.filter((chapter) => chapter.tooShort) };
    const notes = [];
    if (wholeFile) notes.push(['warn', 'Không thấy dòng “Chương 1”, “Chương 2”… nên cả file sẽ là một chương.']);
    if (state.duplicates.size) notes.push(['bad', 'Trùng số chương: ' + [...state.duplicates].slice(0, 12).join(', ') + '. Sửa số, bỏ chọn, hoặc đánh số lại.']);
    if (state.badNumber.length) notes.push(['bad', state.badNumber.length + ' chương chưa có số.']);
    if (state.badTitle.length) notes.push(['bad', state.badTitle.length + ' chương chưa có tên.']);
    if (state.missing.length) notes.push(['warn', 'Trong file không có chương ' + state.missing.slice(0, 12).join(', ') + '. Vẫn đăng được.']);
    if (state.short.length) notes.push(['warn', state.short.length + ' chương dưới 50 ký tự sẽ lưu nháp, chưa đăng.']);
    if (dropped) notes.push(['warn', dropped]);
    SplitList.renderNotes($('notes'), notes);
    $('renumber').hidden = !(state.duplicates.size || state.badNumber.length);
    SplitList.mark(chapters, state);
    SplitList.pickAllState($('pickAll'), picked.length, chapters.length);
    if (chapters.length) {
      const words = picked.reduce((sum, chapter) => sum + chapter.wordCount, 0);
      setStatus('Đã tách ' + count(chapters.length) + ' chương · chọn đăng ' + count(picked.length) + ' chương, ' + count(words) + ' từ', 'ok');
    }
    if (!busy) $('submit').textContent = picked.length ? 'Đăng truyện (' + count(picked.length) + ' chương)' : 'Đăng truyện';
    return state;
  }

  async function split(next) {
    if (busy || !next) return;
    showError('');
    const run = (splitRun += 1);
    file = null;
    chapters = [];
    $('split').hidden = true;
    $('dropName').textContent = next.name;
    $('dropHint').textContent = 'Bấm để chọn file khác.';
    refresh();
    const problem = SplitList.fileProblem(next);
    if (problem) {
      setStatus(problem, 'bad');
      return;
    }
    setStatus('Đang tách chương… Truyện dài có thể mất khoảng nửa phút.');
    try {
      await QinAuth.ensureCsrf();
      const body = new FormData();
      body.set('file', next);
      const result = await QinAuth.api('/publishing/preview', { method: 'POST', body });
      if (run !== splitRun) return;
      file = next;
      wholeFile = result.wholeFile;
      dropped = (result.warnings || []).filter((warning) => warning.code === 'DROPPED_FORMAT').map((warning) => warning.message).join(' ');
      chapters = result.chapters.map((chapter) => ({ ...chapter, selected: true }));
      $('chapters').replaceChildren(...chapters.map((chapter) => SplitList.buildRow(chapter, refresh, 'split-chapter')));
      $('chapters').scrollTop = 0;
      $('includePreamble').checked = false;
      $('preambleRow').hidden = !result.preamble;
      if (result.preamble) {
        $('preambleText').textContent =
          'Trước chương đầu còn ' + count(result.preamble.wordCount) + ' từ: “' + result.preamble.excerpt.slice(0, 120) + '…”. Chọn để đưa vào đầu chương đầu tiên; bỏ trống thì phần này không được đăng.';
      }
      if (!$('title').value.trim() || $('title').dataset.auto === 'true') {
        const fromName = next.name.replace(/\.docx$/i, '').replace(/[_\s]+/g, ' ').replace(/\s*\(\d+\)$/, '').trim();
        $('title').value = (result.suggestedTitle || fromName).slice(0, 100);
        $('title').dataset.auto = 'true';
      }
      $('split').hidden = false;
      refresh();
    } catch (error) {
      if (run === splitRun) setStatus(detail(error), 'bad');
    }
  }

  function firstProblem(state) {
    if (!file) return ['Chưa có file Word. Hãy chọn file ở bước 1.', $('file')];
    if (!selected().length) return ['Chưa chọn chương nào để đăng.', $('pickAll')];
    const bad = chapters.find((chapter) => chapter.selected && (!chapter.number || state.duplicates.has(chapter.number)));
    if (bad) return ['Có chương trùng số hoặc chưa có số. Sửa ở danh sách chương, hoặc bấm “Đánh số lại”.', bad.numberInput];
    if (state.badTitle.length) return ['Có chương chưa có tên.', state.badTitle[0].titleInput];
    if ($('title').value.trim().length < 3) return ['Tên truyện cần ít nhất 3 ký tự.', $('title')];
    if (!$('genre').value) return ['Chưa chọn thể loại.', $('genre')];
    return null;
  }

  function setBusy(value) {
    busy = value;
    $('form').querySelectorAll('input, select, textarea, button').forEach((el) => {
      el.disabled = value;
    });
    $('submit').setAttribute('aria-busy', String(value));
    if (value) $('submit').textContent = 'Đang đăng ' + count(selected().length) + ' chương… Đừng đóng trang.';
    else refresh();
  }

  async function publish(event) {
    event.preventDefault();
    if (busy) return;
    const problem = firstProblem(refresh());
    if (problem) {
      showError(problem[0], problem[1]);
      return;
    }
    showError('');
    const body = new FormData();
    body.set(
      'meta',
      JSON.stringify({
        title: $('title').value.trim(),
        summary: $('summary').value.trim(),
        primaryGenreId: $('genre').value,
        status: $('status').value,
        includePreamble: $('includePreamble').checked,
        chapters: chapters.map(({ key, number, title, selected: on }) => ({ key, number, title: title.trim(), selected: on })),
      }),
    );
    body.set('file', file);
    if ($('cover').files[0]) body.set('cover', $('cover').files[0]);
    setBusy(true);
    try {
      await QinAuth.ensureCsrf();
      const result = await QinAuth.api('/publishing', { method: 'POST', body, headers: { 'Idempotency-Key': publishKey } });
      busy = false;
      $('form').hidden = true;
      $('doneTitle').textContent = 'Đã đăng “' + result.title + '”';
      $('doneText').textContent =
        count(result.published) + ' chương đang công khai.' +
        (result.leftAsDraft ? ' ' + count(result.leftAsDraft) + ' chương quá ngắn được lưu nháp.' : '');
      $('doneRead').href = '/truyen/' + encodeURIComponent(result.slug);
      $('doneEdit').href = '/sang-tac/' + encodeURIComponent(result.slug);
      $('done').hidden = false;
      $('done').focus();
    } catch (error) {
      setBusy(false);
      showError(detail(error));
    }
  }

  SplitList.setupDrop($('drop'), $('file'), split);
  $('title').addEventListener('input', () => {
    $('title').dataset.auto = '';
  });
  $('pickAll').addEventListener('change', () => {
    chapters.forEach((chapter) => {
      chapter.selected = $('pickAll').checked;
    });
    refresh();
  });
  $('renumber').addEventListener('click', () => {
    selected().forEach((chapter, index) => {
      chapter.number = index + 1;
      chapter.numberInput.value = String(index + 1);
    });
    refresh();
  });
  $('cover').addEventListener('change', () => {
    const image = $('cover').files[0];
    if (coverUrl) URL.revokeObjectURL(coverUrl);
    coverUrl = '';
    showError('');
    if (image && image.size > MAX_COVER) {
      $('cover').value = '';
      showError('Ảnh bìa tối đa 10MB.');
    } else if (image) coverUrl = URL.createObjectURL(image);
    $('coverPreview').hidden = !coverUrl;
    $('coverLabel').textContent = coverUrl ? 'Đổi ảnh khác' : 'Chọn ảnh bìa';
    if (coverUrl) $('coverPreview').src = coverUrl;
  });
  $('form').addEventListener('submit', publish);
  window.addEventListener('beforeunload', (event) => {
    if (busy) event.preventDefault();
  });

  (async () => {
    try {
      const user = await QinAuth.fetchMe();
      if (!QinAuth.canPublish(user)) {
        $('form').hidden = true;
        $('denied').hidden = false;
        return;
      }
      const genres = await QinAuth.api('/genres');
      (genres.items || []).forEach((genre) => $('genre').add(new Option(genre.name, genre.id)));
    } catch (error) {
      showError(detail(error));
    }
  })();
})();

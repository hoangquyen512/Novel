/** Danh sách chương tách từ Word, dùng chung cho Tạo truyện và Thêm chương. */
(function (global) {
  const MAX_BYTES = 20 * 1024 * 1024;

  /** Lỗi của file vừa chọn, hoặc null. */
  function fileProblem(file) {
    if (!/\.docx$/i.test(file.name)) return new Error('Chỉ nhận file .docx. Nếu là file .doc cũ, mở bằng Word rồi lưu lại thành .docx.');
    if (file.size > MAX_BYTES) return new Error('File lớn hơn 20MB. Hãy bỏ bớt ảnh trong file hoặc chia thành vài file.');
    return QinAuth.sizeProblem(file.size);
  }

  /** Ô chọn file: bấm hoặc kéo thả. */
  function setupDrop(drop, input, onFile) {
    input.addEventListener('change', () => onFile(input.files[0]));
    ['dragenter', 'dragover'].forEach((name) =>
      drop.addEventListener(name, (event) => {
        event.preventDefault();
        drop.dataset.over = 'true';
      }),
    );
    ['dragleave', 'drop'].forEach((name) =>
      drop.addEventListener(name, (event) => {
        event.preventDefault();
        drop.dataset.over = '';
      }),
    );
    drop.addEventListener('drop', (event) => onFile(event.dataTransfer.files[0]));
  }

  /** Kiểm tra số và tên của các chương đang được chọn. */
  function check(selected) {
    const seen = new Map();
    for (const chapter of selected) seen.set(chapter.number, (seen.get(chapter.number) || 0) + 1);
    const duplicates = new Set([...seen].filter(([number, times]) => number && times > 1).map(([number]) => number));
    const numbers = [...seen.keys()].filter(Boolean).sort((a, b) => a - b);
    const missing = [];
    numbers.forEach((number, index) => {
      const from = index ? numbers[index - 1] + 1 : number;
      if (from < number) missing.push(from === number - 1 ? String(from) : from + '–' + (number - 1));
    });
    return {
      duplicates,
      missing,
      badNumber: selected.filter((chapter) => !chapter.number),
      badTitle: selected.filter((chapter) => !chapter.title.trim()),
    };
  }

  function buildRow(chapter, onChange, testId) {
    const row = document.createElement('div');
    row.className = 'split-row';
    row.setAttribute('data-testid', testId);
    const pick = Object.assign(document.createElement('input'), { type: 'checkbox', checked: chapter.selected });
    pick.setAttribute('aria-label', 'Đăng chương ' + (chapter.number || '') + ' ' + chapter.title);
    pick.addEventListener('change', () => {
      chapter.selected = pick.checked;
      onChange(chapter);
    });
    const number = Object.assign(document.createElement('input'), { type: 'number', min: '1', value: chapter.number ?? '' });
    number.setAttribute('aria-label', 'Số chương');
    number.addEventListener('input', () => {
      const value = Number(number.value);
      chapter.number = Number.isInteger(value) && value > 0 ? value : null;
      onChange(chapter);
    });
    const title = Object.assign(document.createElement('input'), { type: 'text', maxLength: 150, value: chapter.title });
    title.setAttribute('aria-label', 'Tên chương');
    title.addEventListener('input', () => {
      chapter.title = title.value;
      onChange(chapter);
    });
    const words = document.createElement('span');
    words.className = 'split-words';
    words.textContent = Number(chapter.wordCount || 0).toLocaleString('vi-VN') + ' từ';
    const excerpt = document.createElement('p');
    excerpt.textContent = chapter.excerpt || 'Chương này không có nội dung.';
    row.append(pick, number, title, words, excerpt);
    Object.assign(chapter, { row, pick, numberInput: number, titleInput: title });
    return row;
  }

  /** Tô đỏ ô còn sai và làm mờ chương không đăng. */
  function mark(chapters, state) {
    chapters.forEach((chapter) => {
      chapter.row.dataset.off = chapter.selected ? '' : 'true';
      chapter.pick.checked = chapter.selected;
      const badNumber = chapter.selected && (!chapter.number || state.duplicates.has(chapter.number));
      chapter.numberInput.setAttribute('aria-invalid', String(badNumber));
      chapter.titleInput.setAttribute('aria-invalid', String(chapter.selected && !chapter.title.trim()));
    });
  }

  /** Mỗi dòng là [mức độ, nội dung]. */
  function renderNotes(list, notes) {
    list.replaceChildren(
      ...notes.map(([tone, text]) => {
        const item = document.createElement('li');
        item.dataset.tone = tone;
        item.textContent = text;
        return item;
      }),
    );
  }

  function pickAllState(box, picked, total) {
    box.checked = picked === total;
    box.indeterminate = picked > 0 && picked < total;
  }

  global.SplitList = { fileProblem, setupDrop, check, buildRow, mark, renderNotes, pickAllState };
})(window);

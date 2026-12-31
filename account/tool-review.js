/** Kiểm duyệt ở trang Đổi ver: liệt kê tên gốc còn sót để chủ trang đổi tiếp trước khi đăng. */
(function (global) {
  const { esc, count } = Owner;
  const REASONS = {
    spelling: 'Tên gốc viết theo cách khác.',
    short: 'Có thể là cách gọi tắt của nhân vật.',
    broken: 'Tên gốc bị gõ sai.',
    typo: 'Gần giống tên gốc: có thể viết sai, cũng có thể là người khác.',
    inside: 'Nằm trong một tên riêng khác nên đã giữ nguyên.',
    common: 'Có thể chỉ là từ thường nên đã giữ nguyên.',
  };
  const FIRST_ROWS = 12;

  /**
   * box: chỗ hiển thị. onFix(fixes) đổi tiếp, onUndo(phrase) bỏ một lần đổi.
   * Trả về { show({ leftovers, applied, chapters, message }) }.
   */
  function create({ box, onFix, onUndo }) {
    // Giữ những gì chủ trang đã sửa khi danh sách được vẽ lại
    const edits = new Map();
    let items = [];

    const choice = (item) => ({ on: item.level === 'sure', to: item.to, ...edits.get(item.phrase) });

    function sample(item, chapters) {
      return item.samples
        .map((s) => `<li><span>${esc(chapters[s.chapter])}</span> ${esc(s.before)}<mark>${esc(s.match)}</mark>${esc(s.after)}</li>`)
        .join('');
    }

    function row(item, index, chapters) {
      const { on, to } = choice(item);
      return `<li class="review-row" data-index="${index}" data-testid="review-row">
        <label class="checkbox"><input type="checkbox" data-part="on"${on ? ' checked' : ''}> <span><strong>${esc(item.phrase)}</strong> × ${count(item.count)}</span></label>
        <div class="field"><label for="reviewTo${index}">Đổi thành</label><input id="reviewTo${index}" data-part="to" value="${esc(to)}" maxlength="80" autocomplete="off"></div>
        <p class="hint">${REASONS[item.reason]}</p>
        <ul class="review-samples">${sample(item, chapters)}</ul>
      </li>`;
    }

    function group(list, chapters) {
      const rows = list.map((item) => row(item, items.indexOf(item), chapters));
      const rest = rows.slice(FIRST_ROWS);
      return `<ul class="review-list">${rows.slice(0, FIRST_ROWS).join('')}</ul>${
        rest.length ? `<details class="fold-inline"><summary>Xem thêm ${count(rest.length)} cụm</summary><ul class="review-list">${rest.join('')}</ul></details>` : ''
      }`;
    }

    const selected = () => items.filter((item) => choice(item).on && choice(item).to.trim());

    function updateButton() {
      const button = box.querySelector('[data-part="fix"]');
      if (!button) return;
      const chosen = selected();
      button.disabled = !chosen.length;
      button.textContent = chosen.length ? `Đổi tiếp ${count(chosen.length)} cụm đã chọn` : 'Chọn cụm cần đổi';
    }

    function showError(message) {
      const el = box.querySelector('[data-part="error"]');
      el.textContent = message;
      el.className = message ? 'alert error' : 'alert';
    }

    function show({ leftovers, applied, chapters, message }) {
      items = leftovers;
      const sure = items.filter((item) => item.level === 'sure');
      const maybe = items.filter((item) => item.level !== 'sure');
      const undo = applied
        .map((fix) => `<li>${esc(fix.phrase)} → ${esc(fix.to)} × ${count(fix.count)} <button type="button" class="btn-link" data-undo="${esc(fix.phrase)}" aria-label="Bỏ đổi ${esc(fix.phrase)}">Bỏ đổi</button></li>`)
        .join('');
      box.innerHTML = `
        <h2 id="reviewHeading" tabindex="-1">Kiểm duyệt tên còn sót</h2>
        ${message ? `<div class="alert success" role="status">${esc(message)}</div>` : ''}
        <div class="alert ${sure.length ? 'error' : 'success'}" data-testid="review-summary">${
          sure.length
            ? `Còn ${count(sure.length)} cách viết tên gốc chưa đổi.`
            : maybe.length
              ? 'Không còn tên gốc rõ ràng nào. Bạn xem lướt các cụm bên dưới rồi có thể đăng.'
              : 'Không còn tên gốc nào trong truyện.'
        }</div>
        <div>
        ${sure.length ? group(sure, chapters) : ''}
        ${maybe.length ? `<details class="fold-inline" data-testid="review-maybe" open><summary>Cần bạn xem lại (${count(maybe.length)})</summary><p class="hint">Chỉ đánh dấu những cụm đúng là tên gốc.</p>${group(maybe, chapters)}</details>` : ''}
        ${items.length ? '<button type="button" class="btn-p" data-part="fix" data-testid="review-fix"></button>' : ''}
        </div>
        <details class="fold-inline"><summary>Đổi thêm một tên khác</summary>
          <form class="review-typed" data-part="typed">
            <div class="field"><label for="reviewFind">Tên còn thấy trong truyện</label><input id="reviewFind" maxlength="80" autocomplete="off" data-testid="review-find"></div>
            <div class="field"><label for="reviewReplace">Đổi thành</label><input id="reviewReplace" maxlength="80" autocomplete="off" data-testid="review-replace"></div>
            <button class="btn btn-ghost" data-testid="review-typed-fix">Đổi tên này</button>
          </form>
        </details>
        <div class="alert" data-part="error" role="alert"></div>
        ${undo ? `<h3>Đã đổi thêm</h3><ul class="review-applied" data-testid="review-applied">${undo}</ul>` : ''}`;
      updateButton();
    }

    box.addEventListener('input', (event) => {
      const line = event.target.closest('.review-row');
      if (!line) return;
      const item = items[Number(line.dataset.index)];
      const next = choice(item);
      if (event.target.dataset.part === 'on') next.on = event.target.checked;
      if (event.target.dataset.part === 'to') next.to = event.target.value;
      edits.set(item.phrase, next);
      updateButton();
    });

    box.addEventListener('click', (event) => {
      const undo = event.target.closest('[data-undo]');
      if (undo) onUndo(undo.dataset.undo);
      else if (event.target.closest('[data-part="fix"]')) {
        onFix(selected().map((item) => ({ phrase: item.phrase, to: choice(item).to.trim() })));
      }
    });

    box.addEventListener('submit', (event) => {
      event.preventDefault();
      const phrase = box.querySelector('#reviewFind').value.trim();
      const to = box.querySelector('#reviewReplace').value.trim();
      if (!phrase || !to) return showError('Nhập tên còn thấy và tên muốn đổi thành.');
      return onFix([{ phrase, to, typed: true }]);
    });

    return {
      show,
      focus() {
        const heading = box.querySelector('#reviewHeading');
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'start' });
      },
      showError,
      reset() {
        edits.clear();
        items = [];
        box.replaceChildren();
      },
    };
  }

  global.ToolReview = { create };
})(window);

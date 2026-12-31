/** Tiện ích chung cho các trang của chủ trang. */
(function (global) {
  const STATUS = { draft: 'Bản nháp', ongoing: 'Đang ra', completed: 'Hoàn thành', hiatus: 'Tạm dừng', taken_down: 'Đã gỡ' };
  const VISIBILITY = {
    public: ['Công khai', 'ok'],
    unlisted: ['Chỉ ai có link', 'info'],
    private: ['Riêng tư', 'muted'],
    hidden: ['Đang ẩn', 'muted'],
  };

  const esc = (value) =>
    String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const count = (value) => Number(value || 0).toLocaleString('vi-VN');
  const detail = (error) => (error.problem && error.problem.detail) || error.message || 'Có lỗi xảy ra. Hãy thử lại.';
  /** Bỏ dấu để tìm: "Đêm Trăng" khớp với "dem trang". */
  const plain = (text) =>
    String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

  function visibilityChip(value) {
    const [label, tone] = VISIBILITY[value] || [value, 'muted'];
    return `<span class="chip" data-tone="${tone}">${esc(label)}</span>`;
  }

  /** Hộp hỏi lại trước khi làm. Trả về true khi người dùng đồng ý. */
  function confirm({ title, text, action, danger = false }) {
    const dialog = document.createElement('dialog');
    dialog.className = 'dialog';
    dialog.dataset.testid = 'confirm-dialog';
    dialog.setAttribute('aria-labelledby', 'dialogTitle');
    dialog.innerHTML = `<form method="dialog">
      <h2 id="dialogTitle">${esc(title)}</h2>
      <p>${esc(text)}</p>
      <div class="dialog-actions">
        <button class="btn btn-ghost" value="no">Hủy</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" value="yes" data-testid="confirm-yes">${esc(action)}</button>
      </div>
    </form>`;
    document.body.append(dialog);
    dialog.showModal();
    return new Promise((resolve) => {
      dialog.addEventListener('close', () => {
        dialog.remove();
        resolve(dialog.returnValue === 'yes');
      });
    });
  }

  const MAX_COVER = 10 * 1024 * 1024;

  /** Ô chọn ảnh bìa có ảnh xem trước. Gọi `clear()` để bỏ ảnh đang chọn. */
  function setupCover({ input, preview, label, onError }) {
    let url = '';
    function show() {
      const image = input.files[0];
      if (url) URL.revokeObjectURL(url);
      url = '';
      onError('');
      if (image && image.size > MAX_COVER) {
        input.value = '';
        onError('Ảnh bìa tối đa 10MB.');
      } else if (image) url = URL.createObjectURL(image);
      preview.hidden = !url;
      label.textContent = url ? 'Đổi ảnh khác' : 'Chọn ảnh bìa';
      if (url) preview.src = url;
    }
    input.addEventListener('change', show);
    return {
      clear() {
        input.value = '';
        show();
      },
    };
  }

  global.Owner = { STATUS, esc, count, detail, plain, visibilityChip, confirm, setupCover };
})(window);

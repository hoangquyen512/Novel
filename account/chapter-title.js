/** Tên riêng của chương, dùng ở cả máy chủ lẫn trình duyệt. */
(function (root) {
  /** "Chương 12" hay "Chương 12: Gặp lại" thì bỏ phần trùng với số chương. */
  function ownChapterTitle(chapter) {
    const title = String(chapter.title || '').normalize('NFC').trim();
    return title.replace(new RegExp(`^chương\\s*0*${Number(chapter.number)}(?!\\.?\\d)[\\s:：.\\-–—]*`, 'i'), '').trim();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { ownChapterTitle };
  else root.ownChapterTitle = ownChapterTitle;
})(this);

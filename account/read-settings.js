/** Cỡ chữ và màu nền khi đọc, nhớ trên trình duyệt. Chạy trước khi vẽ chữ để trang không nháy. */
(function (global) {
  const KEY = 'qc.reader';
  const SIZES = [16, 18, 20, 22, 24, 28];
  const THEMES = ['light', 'sepia', 'dark'];
  const settings = { size: 18, theme: 'light' };

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (SIZES.includes(saved.size)) settings.size = saved.size;
    if (THEMES.includes(saved.theme)) settings.theme = saved.theme;
  } catch (_) {}

  function apply() {
    document.body.dataset.readerTheme = settings.theme;
    document.body.style.setProperty('--reader-size', settings.size / 16 + 'rem');
  }

  function change(next) {
    Object.assign(settings, next);
    apply();
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  apply();
  global.ReadSettings = { settings, SIZES, change };
})(window);

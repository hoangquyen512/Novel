/** Client dùng chung cho các trang ở :3456, gọi /api/v1 (proxy sang Nest). */
(function (global) {
  let csrfToken = null;

  /** Số byte một lần gửi mà nơi đặt trang nhận được; 0 là không giới hạn riêng. Do /account/site.js cho biết. */
  const uploadLimit = (global.QIN_SITE && global.QIN_SITE.uploadLimit) || 0;
  const megabytes = (bytes) => (bytes / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + 'MB';

  /** File quá lớn với trang này: báo trước khi tải lên, kèm `openAt` là chính trang này ở nơi nhận file lớn. */
  function sizeProblem(bytes) {
    if (!uploadLimit || bytes <= uploadLimit) return null;
    const error = new Error('Nội dung gửi lên nặng ' + megabytes(bytes) + ', trang này nhận tối đa ' + megabytes(uploadLimit) + ' mỗi lần.');
    error.openAt = '/render' + location.pathname + location.search;
    return error;
  }

  const RETRY_MS = 3000;
  const WAKE_MS = 90000;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /** Render tự trả 502 này khi API đang ngủ: yêu cầu chưa tới API nên gửi lại không bị trùng. */
  const asleep = (res) => res.status === 502 && /no-deploy|hibernate/.test(res.headers.get('x-render-routing') || '');

  /** Trang của chủ trang (owner.js bật `waitsForApi`) tự chờ API thức dậy; trang đọc và góp ý có lời nhắn chờ riêng. */
  async function send(url, init) {
    const giveUpAt = Date.now() + WAKE_MS;
    for (;;) {
      const res = await fetch(url, init);
      if (!global.QinAuth.waitsForApi || !asleep(res) || Date.now() > giveUpAt) return res;
      await wait(RETRY_MS);
    }
  }

  async function api(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    if (options.json !== undefined) headers['Content-Type'] = 'application/json';
    const method = (options.method || 'GET').toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
    const tooLarge = options.body instanceof FormData && sizeProblem(new Blob([...options.body.values()]).size);
    if (tooLarge) throw tooLarge;
    const res = await send('/api/v1' + path, {
      method,
      headers,
      credentials: 'include',
      body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
    });
    if (res.status === 204) return undefined;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      // Mở thêm một tab khác thì mã của tab này hết hiệu lực: lấy mã mới rồi gửi lại đúng một lần.
      if (data.code === 'CSRF_FAILED' && !options.csrfRetried) {
        csrfToken = null;
        await ensureCsrf();
        return api(path, { ...options, csrfRetried: true });
      }
      const err = new Error(data.detail || 'Yêu cầu thất bại');
      err.problem = data;
      err.status = res.status;
      throw err;
    }
    if (data && data.csrfToken) csrfToken = data.csrfToken;
    return data;
  }

  async function ensureCsrf() {
    if (csrfToken) return csrfToken;
    const data = await api('/auth/csrf');
    csrfToken = data.csrfToken;
    return csrfToken;
  }

  async function fetchMe() {
    try {
      await ensureCsrf();
      return await api('/me');
    } catch (e) {
      if (e.status === 401) return null;
      throw e;
    }
  }

  /** Phiên của chủ trang, mở khi đăng nhập ở /admin. Máy chủ vẫn kiểm tra quyền ở từng API. */
  function canPublish(user) {
    const roles = (user && user.roles) || [];
    return roles.includes('admin') || roles.includes('author');
  }

  /** Truyện đang đọc, nhớ ngay trên trình duyệt vì người đọc không có tài khoản. */
  const READING_KEY = 'qc.reading';
  const READING_MAX = 6;

  function readingList() {
    try {
      const items = JSON.parse(localStorage.getItem(READING_KEY) || '[]');
      return Array.isArray(items) ? items.filter((item) => item && item.slug && item.number) : [];
    } catch (_) {
      return [];
    }
  }

  function saveReading(slug, number) {
    try {
      const items = [{ slug, number }, ...readingList().filter((item) => item.slug !== slug)];
      localStorage.setItem(READING_KEY, JSON.stringify(items.slice(0, READING_MAX)));
    } catch (_) {}
  }

  global.QinAuth = { api, ensureCsrf, fetchMe, canPublish, sizeProblem, readingList, saveReading };
})(window);

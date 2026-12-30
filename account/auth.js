/** Client dùng chung cho các trang ở :3456, gọi /api/v1 (proxy sang Nest). */
(function (global) {
  let csrfToken = null;

  async function api(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    if (options.json !== undefined) headers['Content-Type'] = 'application/json';
    const method = (options.method || 'GET').toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
    const res = await fetch('/api/v1' + path, {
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

  global.QinAuth = { api, ensureCsrf, fetchMe, canPublish, readingList, saveReading };
})(window);

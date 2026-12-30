'use client';

import { FormEvent, useEffect, useState } from 'react';
import { SessionUser, api, ensureCsrf, fetchMe } from '@/lib/api';

const TOS = process.env.NEXT_PUBLIC_AUTHOR_TOS_VERSION || '2026-09-24';

export default function BecomeAuthorPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchMe().then((u) => {
      if (!u) window.location.href = '/login';
      else setUser(u);
    });
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!agree) {
      setError('Bạn phải tick đồng ý điều khoản sáng tác.');
      return;
    }
    setLoading(true);
    try {
      await ensureCsrf();
      const updated = await api<SessionUser>('/me/become-author', {
        method: 'POST',
        json: { tosVersion: TOS },
      });
      setUser(updated);
      setSuccess(user.roles.includes('author') ? 'Bạn đã là tác giả.' : 'Bạn đã trở thành tác giả.');
    } catch (err) {
      const e2 = err as { problem?: { detail?: string }; message?: string };
      setError(e2.problem?.detail || e2.message || 'Không đăng ký được.');
    } finally {
      setLoading(false);
    }
  }

  if (!user) return <div className="panel">Đang tải…</div>;

  return (
    <div className="panel" data-testid="become-author-page">
      <h1 style={{ fontFamily: 'var(--font-display)', marginTop: 0 }}>Đăng ký làm tác giả</h1>
      <p style={{ color: 'var(--color-text-secondary)' }}>
        Cần đồng ý điều khoản. Admin sẽ duyệt trước khi bạn thành tác giả. Phiên bản điều khoản: <code>{TOS}</code>
      </p>
      {error && (
        <div className="alert alert-error" data-testid="become-author-error">
          {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" data-testid="become-author-success">
          {success}
        </div>
      )}
      <form onSubmit={onSubmit}>
        <label className="checkbox">
          <input
            type="checkbox"
            data-testid="become-author-agree"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
          />
          <span>Tôi đã đọc và đồng ý Điều khoản sáng tác QinComic (phiên bản {TOS}).</span>
        </label>
        <button className="btn btn-primary" style={{ width: 'auto' }} data-testid="become-author-submit" disabled={loading}>
          {loading ? 'Đang xử lý…' : 'Xác nhận trở thành tác giả'}
        </button>
      </form>
    </div>
  );
}

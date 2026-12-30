'use client';

import Link from 'next/link';
import { FormEvent, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, ensureCsrf } from '@/lib/api';
import { Suspense } from 'react';

function ResetForm() {
  const params = useSearchParams();
  const token = useMemo(() => params.get('token') || '', [params]);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await ensureCsrf();
      await api('/auth/password/reset', { method: 'POST', json: { token, password } });
      setSuccess('Đặt lại mật khẩu thành công. Bạn có thể đăng nhập.');
    } catch (err) {
      const e2 = err as { problem?: { detail?: string }; message?: string };
      setError(e2.problem?.detail || e2.message || 'Không đặt lại được mật khẩu.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card" data-testid="reset-page">
      <h1>Đặt lại mật khẩu</h1>
      <p className="lead">Liên kết chỉ dùng một lần và hết hạn sau 60 phút.</p>
      {error && (
        <div className="alert alert-error" data-testid="reset-error">
          {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" data-testid="reset-success">
          {success} <Link href="/login">Đăng nhập</Link>
        </div>
      )}
      {!success && (
        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="password">Mật khẩu mới</label>
            <input
              id="password"
              data-testid="reset-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" data-testid="reset-submit" disabled={loading || !token} type="submit">
            {loading ? 'Đang lưu…' : 'Đặt lại mật khẩu'}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="auth-card">Đang tải…</div>}>
      <ResetForm />
    </Suspense>
  );
}

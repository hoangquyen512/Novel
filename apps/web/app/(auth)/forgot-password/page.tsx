'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { api, ensureCsrf } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await ensureCsrf();
      const res = await api<{ message: string }>('/auth/password/forgot', {
        method: 'POST',
        json: { email },
      });
      setMessage(res.message);
    } catch (err) {
      const e2 = err as { problem?: { detail?: string }; message?: string };
      setError(e2.problem?.detail || e2.message || 'Không gửi được yêu cầu.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card" data-testid="forgot-page">
      <h1>Quên mật khẩu</h1>
      <p className="lead">Nhập email — nếu tài khoản tồn tại, bạn sẽ nhận hướng dẫn đặt lại.</p>
      {error && <div className="alert alert-error">{error}</div>}
      {message && (
        <div className="alert alert-success" data-testid="forgot-success">
          {message}
        </div>
      )}
      <form onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            data-testid="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" data-testid="forgot-submit" disabled={loading} type="submit">
          {loading ? 'Đang gửi…' : 'Gửi liên kết'}
        </button>
      </form>
      <p style={{ marginTop: '1rem' }}>
        <Link href="/login">Quay lại đăng nhập</Link>
      </p>
    </div>
  );
}

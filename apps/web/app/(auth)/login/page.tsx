'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { api, ensureCsrf } from '@/lib/api';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await ensureCsrf();
      await api('/auth/login', { method: 'POST', json: { email, password } });
      window.location.href = '/';
    } catch (err) {
      const e2 = err as { problem?: { detail?: string }; message?: string };
      setError(e2.problem?.detail || e2.message || 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card" data-testid="login-page">
      <h1>Đăng nhập</h1>
      <p className="lead">Dùng email và mật khẩu đã đăng ký.</p>
      {error && (
        <div className="alert alert-error" role="alert" data-testid="login-error">
          {error}
        </div>
      )}
      <form onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            data-testid="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Mật khẩu</label>
          <input
            id="password"
            data-testid="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" data-testid="login-submit" disabled={loading} type="submit">
          {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
      <p style={{ marginTop: '1rem', fontSize: '0.9rem' }}>
        <Link href="/forgot-password">Quên mật khẩu?</Link>
        {' · '}
        <Link href="/register">Đăng ký</Link>
      </p>
    </div>
  );
}

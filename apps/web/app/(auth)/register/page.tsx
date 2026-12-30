'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { api, ensureCsrf } from '@/lib/api';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!agree) {
      setError('Bạn cần đồng ý điều khoản và chính sách bảo mật.');
      return;
    }
    setLoading(true);
    try {
      await ensureCsrf();
      await api('/auth/register', {
        method: 'POST',
        json: {
          email,
          password,
          displayName,
          consents: {
            termsVersion: process.env.NEXT_PUBLIC_TERMS_VERSION || '2026-09-24',
            privacyVersion: process.env.NEXT_PUBLIC_PRIVACY_VERSION || '2026-09-24',
            marketing: false,
          },
        },
      });
      setSuccess('Đăng ký thành công. Kiểm tra email để xác minh tài khoản.');
      setTimeout(() => {
        window.location.href = '/';
      }, 800);
    } catch (err) {
      const e2 = err as { problem?: { detail?: string }; message?: string };
      setError(e2.problem?.detail || e2.message || 'Đăng ký thất bại.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card" data-testid="register-page">
      <h1>Đăng ký</h1>
      <p className="lead">Tạo tài khoản Reader — bút danh sẽ hiển thị công khai.</p>
      {error && (
        <div className="alert alert-error" role="alert" data-testid="register-error">
          {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" role="status" data-testid="register-success">
          {success}
        </div>
      )}
      <form onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="displayName">Bút danh</label>
          <input
            id="displayName"
            data-testid="register-displayName"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            pattern="[A-Za-z0-9_\-]{3,30}"
          />
          <div className="hint">3–30 ký tự: chữ, số, _ hoặc -</div>
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            data-testid="register-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Mật khẩu</label>
          <input
            id="password"
            data-testid="register-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="hint">Tối thiểu 8 ký tự, gồm chữ và số</div>
        </div>
        <label className="checkbox">
          <input
            type="checkbox"
            data-testid="register-agree"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
          />
          <span>Tôi đồng ý Điều khoản sử dụng và Chính sách bảo mật.</span>
        </label>
        <button className="btn btn-primary" data-testid="register-submit" disabled={loading} type="submit">
          {loading ? 'Đang tạo tài khoản…' : 'Đăng ký'}
        </button>
      </form>
      <p style={{ marginTop: '1rem', fontSize: '0.9rem' }}>
        Đã có tài khoản? <Link href="/login">Đăng nhập</Link>
      </p>
    </div>
  );
}

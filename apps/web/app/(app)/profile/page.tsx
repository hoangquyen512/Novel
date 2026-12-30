'use client';

import { FormEvent, useEffect, useState } from 'react';
import { SessionUser, api, ensureCsrf, fetchMe } from '@/lib/api';

export default function ProfilePage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [socialWebsite, setSocialWebsite] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchMe()
      .then((u) => {
        if (!u) {
          window.location.href = '/login';
          return;
        }
        setUser(u);
        setDisplayName(u.displayName);
        setBio(u.bio || '');
        setSocialWebsite(u.socialWebsite || '');
      })
      .catch((err) => setError(err.message));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await ensureCsrf();
      const updated = await api<SessionUser>('/me', {
        method: 'PATCH',
        json: { displayName, bio, socialWebsite },
      });
      setUser(updated);
      setSuccess('Đã cập nhật hồ sơ.');
    } catch (err) {
      const e2 = err as { problem?: { detail?: string }; message?: string };
      setError(e2.problem?.detail || e2.message || 'Cập nhật thất bại.');
    } finally {
      setLoading(false);
    }
  }

  if (!user) {
    return (
      <div className="panel" data-testid="profile-loading">
        Đang tải hồ sơ từ CSDL…
      </div>
    );
  }

  return (
    <div className="panel" data-testid="profile-page">
      <h1 style={{ fontFamily: 'var(--font-display)', marginTop: 0 }}>Hồ sơ cá nhân</h1>
      <p style={{ color: 'var(--color-text-secondary)' }}>
        Email: <strong data-testid="profile-email">{user.email}</strong>
        {' · '}
        Vai trò:{' '}
        {user.roles.map((r) => (
          <span className="badge" key={r}>
            {r}
          </span>
        ))}
        {' · '}
        {user.emailVerified ? (
          <span className="badge">đã xác minh email</span>
        ) : (
          <span className="badge badge-locked">chưa xác minh email</span>
        )}
      </p>
      {error && (
        <div className="alert alert-error" data-testid="profile-error">
          {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" data-testid="profile-success">
          {success}
        </div>
      )}
      <form onSubmit={onSubmit} className="stack">
        <div className="field">
          <label htmlFor="displayName">Bút danh</label>
          <input
            id="displayName"
            data-testid="profile-displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="bio">Giới thiệu</label>
          <textarea
            id="bio"
            data-testid="profile-bio"
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="website">Website</label>
          <input
            id="website"
            data-testid="profile-website"
            value={socialWebsite}
            onChange={(e) => setSocialWebsite(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" style={{ width: 'auto' }} data-testid="profile-save" disabled={loading}>
          {loading ? 'Đang lưu…' : 'Lưu hồ sơ'}
        </button>
      </form>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SessionUser, api, ensureCsrf, fetchMe, setCsrfToken } from '@/lib/api';

const TOOLS = process.env.NEXT_PUBLIC_TOOLS_ORIGIN || 'http://localhost:3456';

export function FeatureMenu() {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  if (!user) return null;

  const isAdmin = user.roles.includes('admin');
  const isAuthor = user.roles.some((role) => role === 'author' || role === 'admin');

  async function logout() {
    await ensureCsrf();
    await api('/auth/logout', { method: 'POST' });
    setCsrfToken(null);
    window.location.href = '/';
  }

  return (
    <section className="feature-menu" id="tinh-nang" data-testid="feature-menu" aria-label="Tính năng">
      <h2 className="home-block-title">Tính năng · {user.displayName}</h2>
      <div className="feature-menu__grid">
        <Link className="feature-menu__item" href="/profile" data-testid="nav-profile">
          Hồ sơ
        </Link>
        <a className="feature-menu__item" href={`${TOOLS}/tools`} data-testid="nav-tools">
          Tải truyện &amp; Download
        </a>
        <a className="feature-menu__item" href={`${TOOLS}/tools?open=feedback`} data-testid="nav-feedback">
          Báo lỗi góp ý
        </a>
        <a className="feature-menu__item" href={`${TOOLS}/admin`} data-testid="nav-feedback-admin">
          Admin
        </a>
        {isAdmin ? (
          <Link className="feature-menu__item" href="/admin/users" data-testid="nav-admin-users">
            Quản lý user
          </Link>
        ) : null}
        {isAuthor ? (
          <Link className="feature-menu__item" href="/stories/mine" data-testid="nav-my-stories">
            Truyện của tôi
          </Link>
        ) : (
          <Link className="feature-menu__item" href="/become-author" data-testid="nav-become-author">
            Đăng ký tác giả
          </Link>
        )}
        <button type="button" className="feature-menu__item" onClick={logout} data-testid="nav-logout">
          Đăng xuất
        </button>
      </div>
    </section>
  );
}

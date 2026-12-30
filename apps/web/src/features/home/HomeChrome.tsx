'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { SessionUser, api, ensureCsrf, fetchMe, setCsrfToken } from '@/lib/api';

export function HomeChrome() {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    window.location.href = q ? `/stories?q=${encodeURIComponent(q)}` : '/stories';
  }

  async function logout() {
    await ensureCsrf();
    await api('/auth/logout', { method: 'POST' });
    setCsrfToken(null);
    window.location.href = '/';
  }

  const isAdmin = !!user?.roles?.includes('admin');
  const canWrite = !!user?.roles?.some((role) => role === 'author' || role === 'admin' || role === 'moderator');
  const writeHref = !user ? '/login' : canWrite ? '/stories/mine' : '/become-author';
  const initial = user?.displayName?.slice(0, 1) || 'Q';

  return (
    <header className="home-top" data-testid="home-top">
      <Link href="/" className="home-top__brand" data-testid="brand">
        <img src="/brand/qincomic-logo.png?v=2" width={40} height={40} alt="" />
        <span>QinComic</span>
      </Link>
      <form className="home-search" onSubmit={onSearch} role="search">
        <label className="sr-only" htmlFor="home-q">
          Tìm truyện
        </label>
        <input
          id="home-q"
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm truyện, tác giả…"
          data-testid="home-search"
        />
      </form>
      <Link className="home-write" href={writeHref} data-testid="nav-write">
        Đăng truyện
      </Link>
      <div className="home-user">
        {user === undefined ? (
          <span className="home-user__placeholder" aria-hidden />
        ) : user ? (
          <>
            <button
              type="button"
              className="home-user__avatar"
              aria-expanded={open}
              aria-haspopup="menu"
              data-testid="home-user-menu"
              onClick={() => setOpen((value) => !value)}
            >
              {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <span>{initial}</span>}
            </button>
            {open ? (
              <div className="home-user__menu" role="menu">
                <Link href={writeHref} role="menuitem" data-testid="nav-write-menu">
                  Đăng truyện
                </Link>
                <Link href="/profile" role="menuitem" data-testid="nav-profile">
                  Hồ sơ
                </Link>
                {isAdmin ? (
                  <Link href="/admin/users" role="menuitem" data-testid="nav-admin">
                    Admin
                  </Link>
                ) : null}
                <button type="button" role="menuitem" data-testid="nav-logout" onClick={logout}>
                  Đăng xuất
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <Link className="home-user__login" href="/login" data-testid="nav-login">
            Đăng nhập
          </Link>
        )}
      </div>
    </header>
  );
}

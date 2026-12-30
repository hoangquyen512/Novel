'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SessionUser, fetchMe } from '@/lib/api';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);
  const isHome = pathname === '/';

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  return (
    <div className={isHome ? 'shell shell-home' : 'shell'}>
      {isHome ? null : (
        <header className="topnav">
          <Link href="/" className="brand" data-testid="brand">
            <img
              className="brand-mark"
              src="/brand/qincomic-logo.png?v=2"
              width={36}
              height={36}
              alt=""
              data-testid="brand-logo"
            />
            <span className="brand-text">
              Qin<span>Comic</span>
            </span>
          </Link>
          <nav className="nav-links" data-testid="main-nav">
            <Link href="/stories" data-testid="nav-explore">
              Khám phá
            </Link>
            <Link
              href={
                user
                  ? user.roles.some((role) => role === 'author' || role === 'admin' || role === 'moderator')
                    ? '/stories/mine'
                    : '/become-author'
                  : '/login'
              }
              data-testid="nav-write"
            >
              Đăng truyện
            </Link>
            {user === undefined ? (
              <span>Đang tải…</span>
            ) : user ? (
              <Link href="/profile" data-testid="nav-profile">
                Hồ sơ ({user.displayName})
              </Link>
            ) : (
              <>
                <Link href="/login" data-testid="nav-login">
                  Đăng nhập
                </Link>
                <Link href="/register" data-testid="nav-register">
                  Đăng ký
                </Link>
              </>
            )}
          </nav>
        </header>
      )}
      <main>{children}</main>
    </div>
  );
}
